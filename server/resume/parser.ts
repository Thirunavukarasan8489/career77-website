import "server-only";
import { z } from "zod";
import type { ResumeContent } from "@/db/models/resumeVersion";
import { runJson } from "@/server/ai-gateway/client";
import { appearsIn } from "@/server/ai-gateway/guard";
import { RESUME_PARSE } from "@/server/ai-gateway/prompts";

export class ResumeFileError extends Error {
  constructor(public readonly publicMessage: string) {
    super("resume_file");
    this.name = "ResumeFileError";
  }
}

const MAX_TEXT = 40_000;
const MAX_UNZIPPED = 60 * 1024 * 1024;

/** Reads the ZIP directory only: entry names and unpacked sizes, without unpacking anything. */
function zipEntries(buf: Buffer): { name: string; size: number }[] {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > buf.length) throw new ResumeFileError("That DOCX file is damaged. Try saving it again.");
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const out: { name: string; size: number }[] = [];
  for (let i = 0; i < count; i++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) throw new ResumeFileError("That DOCX file is damaged. Try saving it again.");
    const nameLen = buf.readUInt16LE(at + 28);
    out.push({ name: buf.toString("utf8", at + 46, at + 46 + nameLen), size: buf.readUInt32LE(at + 24) });
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return out;
}

/** The browser's file type is only a claim, so the content is checked before any parser opens it. */
export function checkFile(buf: Buffer, kind: "pdf" | "docx"): void {
  if (kind === "pdf") {
    if (!buf.subarray(0, 1024).includes("%PDF-")) throw new ResumeFileError("That file isn't a real PDF.");
    const raw = buf.toString("latin1");
    if (/\/(?:JavaScript|JS|Launch|EmbeddedFile)\b/.test(raw)) throw new ResumeFileError("That PDF contains scripts or attachments. Export it again as a plain PDF.");
    if (/\/Encrypt\b/.test(raw)) throw new ResumeFileError("That PDF is locked. Remove the password and upload it again.");
    return;
  }
  if (!buf.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new ResumeFileError("That file isn't a real DOCX.");
  const entries = zipEntries(buf);
  if (!entries.some((e) => e.name === "word/document.xml")) throw new ResumeFileError("That file isn't a real DOCX.");
  if (entries.some((e) => /vbaProject|\.bin$|activeX|embeddings\//i.test(e.name))) throw new ResumeFileError("That document contains macros or embedded files. Save a plain copy and try again.");
  if (entries.length > 2000 || entries.reduce((t, e) => t + e.size, 0) > MAX_UNZIPPED) throw new ResumeFileError("That document is too large to open.");
}

export async function extractText(buf: Buffer, kind: "pdf" | "docx"): Promise<string> {
  // Loaded before the try block: a problem on our side must not be reported as a bad file.
  const [{ getDocumentProxy }, mammoth] = await Promise.all([import("unpdf"), import("mammoth")]);
  let text: string;
  try {
    if (kind === "pdf") {
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      if (pdf.numPages > 12) throw new ResumeFileError("That PDF has more than 12 pages. Upload only your resume.");
      const pages: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const content = await (await pdf.getPage(i)).getTextContent();
        let page = "";
        let lastY: number | null = null;
        for (const item of content.items) {
          if (!("str" in item)) continue;
          const y = (item.transform as number[])[5] ?? 0;
          if (lastY !== null && Math.abs(y - lastY) > 2 && !page.endsWith("\n")) page += "\n";
          page += item.str + (item.hasEOL ? "\n" : "");
          lastY = y;
        }
        pages.push(page);
      }
      text = pages.join("\n");
    } else {
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    }
  } catch (err) {
    if (err instanceof ResumeFileError) throw err;
    throw new ResumeFileError("We couldn't open that file. Try exporting it again.");
  }
  text = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 80) throw new ResumeFileError("We couldn't find text in that file. If it is a scan, upload a version with selectable text.");
  if (text.length > MAX_TEXT) throw new ResumeFileError("That document is longer than a resume. Upload a shorter version.");
  return text;
}

const parsedSchema = z.object({
  name: z.string(),
  location: z.string(),
  email: z.string(),
  phone: z.string(),
  summary: z.string(),
  experience: z.array(z.object({ title: z.string(), org: z.string(), dates: z.string(), bullets: z.array(z.string()) })),
  projects: z.array(z.object({ name: z.string(), detail: z.string() })),
  skills: z.array(z.string()),
  education: z.array(z.string()),
});

const HEADINGS: [RegExp, "summary" | "experience" | "projects" | "skills" | "education" | "other"][] = [
  [/^(professional |career )?(summary|profile|objective|about( me)?)$/i, "summary"],
  [/^(work |professional )?(experience|employment|work history|internships?)$/i, "experience"],
  [/^(personal |academic |key )?projects?$/i, "projects"],
  [/^(technical |key |core )?skills?$/i, "skills"],
  [/^(education|academics|qualifications?)$/i, "education"],
  [/^(certifications?|achievements?|awards?|languages?|interests|hobbies|references|declaration)$/i, "other"],
];
const BULLET = /^\s*[•●▪◦‣*·–-]\s*/;
const DATES = /((?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:present|now|current|(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:19|20)\d{2}))/i;

/** A simple heading-based parser. It is used when no AI key is set, and never fills in what it cannot find. */
export function parseByHeadings(text: string): ResumeContent {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const out: ResumeContent = { name: lines[0]?.slice(0, 80) ?? "", location: "", email: "", phone: "", summary: "", experience: [], projects: [], skills: [], education: [] };
  out.email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "";
  out.phone = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/)?.[0] ?? "";
  let section: string = "header";
  for (const line of lines.slice(1)) {
    const heading = HEADINGS.find(([re]) => re.test(line.replace(/[:\s]+$/, "")));
    if (heading) {
      section = heading[1];
      continue;
    }
    const body = line.replace(BULLET, "");
    if (section === "header") {
      const first = line.split(/\s*[·|,]\s*/)[0] ?? "";
      if (!out.location && /^[A-Za-z .]{3,40}$/.test(first)) out.location = first;
    } else if (section === "summary") out.summary = `${out.summary} ${body}`.trim();
    else if (section === "experience") {
      const last = out.experience[out.experience.length - 1];
      if (BULLET.test(line) && last) last.bullets.push(body);
      else {
        const dates = body.match(DATES)?.[0] ?? "";
        const rest = body.replace(dates, "").replace(/[\s,|·()–-]+$/, "");
        if (dates && !rest && last && !last.dates) last.dates = dates;
        else if (!dates && last && last.bullets.length && !/[·|]| at /.test(body)) last.bullets[last.bullets.length - 1] += ` ${body}`;
        else {
          const [title = "", ...org] = rest.split(/\s*(?:·|\||, | at | – | — )\s*/);
          out.experience.push({ title, org: org.join(", "), dates, bullets: [] });
        }
      }
    } else if (section === "projects") {
      const [name = "", ...detail] = body.split(/\s*(?:—|–|:| - )\s*/);
      const last = out.projects[out.projects.length - 1];
      if (BULLET.test(line) && last && !last.detail) last.detail = body;
      else out.projects.push({ name, detail: detail.join(" ") });
    } else if (section === "skills") out.skills.push(...body.replace(/^[\w &/]+:\s*/, "").split(/\s*[,·|;•]\s*/).filter(Boolean));
    else if (section === "education") out.education.push(body);
  }
  return out;
}

/** Drops any field the model returned that is not in the document. */
export function keepOnlyCopied(c: ResumeContent, text: string): ResumeContent {
  const ok = (v: string) => (appearsIn(v, text) ? v.trim() : "");
  const list = (xs: string[]) => xs.map(ok).filter(Boolean);
  return {
    name: ok(c.name), location: ok(c.location), email: ok(c.email), phone: ok(c.phone), summary: ok(c.summary),
    experience: c.experience.map((e) => ({ title: ok(e.title), org: ok(e.org), dates: ok(e.dates), bullets: list(e.bullets) })).filter((e) => e.title || e.org || e.bullets.length),
    projects: c.projects.map((p) => ({ name: ok(p.name), detail: ok(p.detail) })).filter((p) => p.name || p.detail),
    skills: list(c.skills),
    education: list(c.education),
  };
}

export async function parseResume(text: string): Promise<ResumeContent> {
  const { output } = await runJson({ prompt: RESUME_PARSE, tier: "fast", data: { resumeText: text }, schema: parsedSchema, effort: "low", sample: () => parseByHeadings(text) });
  return keepOnlyCopied(output, text);
}
