import "server-only";
import { z } from "zod";
import type { ResumeContent } from "@/db/models/resumeVersion";
import { runJson } from "@/server/ai-gateway/client";
import { appearsIn } from "@/server/ai-gateway/guard";
import { RESUME_PARSE } from "@/server/ai-gateway/prompts";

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
