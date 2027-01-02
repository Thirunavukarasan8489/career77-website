import "server-only";
import type { ClientSession } from "mongoose";
import { isObjectId, op, withTransaction } from "@/config/database";
import { Resume, type ResumeDoc } from "./resume.model";
import { ResumeVersion, SECTION_KEYS, type ResumeContent, type ResumeVersionDoc, type SectionKey } from "./resume-version.model";
import { env } from "@/config/env";
import { addJob } from "@/jobs/job-queue";
import { assertAiConsent } from "@/modules/candidate/candidate-consent";
import { createOnce } from "@/modules/credit/create-once";
import { getCreditCost } from "@/modules/credit/credit-costs";
import { reserveCredits } from "@/modules/credit/credit-ledger";
import { AppError, notFound } from "@/utils/errors";
import { newId } from "@/utils/ids";
import { logger } from "@/config/logger";
import { getRoleSkills } from "@/modules/skill/target-roles";
import { deleteFile, getDownloadUrl, getFileSize, getUploadUrl } from "@/utils/storage";
import { replaceLine } from "./resume-review";
import { RESUME_TYPES } from "./resume.schema";
import { overallScore, scoreSections, sectionNote } from "./resume-score";

export async function createUpload(candidateId: string, f: { fileName: string; contentType: keyof typeof RESUME_TYPES; size: number }) {
  if (f.size > env.RESUME_MAX_MB * 1024 * 1024) throw new AppError(413, "FILE_TOO_LARGE", `Your file is over ${env.RESUME_MAX_MB} MB. Try a smaller one.`);
  await assertAiConsent(candidateId);
  const storageKey = `resumes/${candidateId}/${newId()}.${RESUME_TYPES[f.contentType]}`;
  const doc = await Resume.create({ candidateId, ...f, storageKey });
  return { resumeId: String(doc._id), url: await getUploadUrl(storageKey, f.contentType, f.size), contentType: f.contentType };
}

/** Called once the browser has finished uploading. Holds the credits and queues the work, once for each upload. */
export async function confirmUpload(candidateId: string, resumeId: string): Promise<{ status: string }> {
  if (!isObjectId(resumeId)) throw notFound();
  const doc = await Resume.findOne({ _id: resumeId, candidateId }).lean<ResumeDoc>();
  if (!doc) throw notFound();
  if (doc.status !== "awaiting_upload") return { status: doc.status };
  await assertAiConsent(candidateId);
  if ((await getFileSize(doc.storageKey)) !== doc.size) throw new AppError(409, "UPLOAD_INCOMPLETE", "The upload didn't finish. Please try again.");

  const credits = await getCreditCost("resume_analysis");
  await withTransaction(async (session) => {
    const claimed = await Resume.updateOne({ _id: resumeId, candidateId, status: "awaiting_upload" }, { $set: { status: "processing" } }, { session });
    if (!claimed.modifiedCount) return; // another request was first
    await reserveCredits({ candidateId, credits, jobId: resumeId, description: "Resume review" }, session);
    await addJob("readResume", { resumeId }, { session });
  });
  return { status: "processing" };
}

export async function getResumeStatus(candidateId: string, resumeId: string) {
  if (!isObjectId(resumeId)) throw notFound();
  const doc = await Resume.findOne({ _id: resumeId, candidateId }).select("status failure").lean();
  if (!doc) throw notFound();
  return { status: doc.status, failure: doc.failure ?? null };
}

/** Saves a version with the next number. Two at once can't get the same one: MongoDB runs the second transaction again. */
export async function addVersion(v: Pick<ResumeVersionDoc, "candidateId" | "resumeId" | "label" | "content"> & Partial<ResumeVersionDoc>, session: ClientSession): Promise<string> {
  const last = await ResumeVersion.findOne({ candidateId: v.candidateId }).sort({ number: -1 }).select("number").session(session).lean();
  const [version] = await ResumeVersion.create([{ ...v, number: (last?.number ?? 0) + 1 }], { session });
  if (!version) throw new Error("resume version not saved");
  return String(version._id);
}

export async function createTailored(candidateId: string, role: string, key: string): Promise<string> {
  await assertAiConsent(candidateId);
  const base = await ResumeVersion.findOne({ candidateId, status: "ready" }).sort({ number: -1 }).lean<ResumeVersionDoc>();
  if (!base) throw new AppError(409, "NO_RESUME", "Upload a resume first.");
  const credits = await getCreditCost("resume_tailoring");
  return createOnce(candidateId, `tailor:${key}`, async (_id, session) => {
    await reserveCredits({ candidateId, credits, jobId: _id, description: "Resume for a role" }, session);
    await addVersion({ _id, candidateId: base.candidateId, resumeId: base.resumeId, label: `Tailored for ${role}`, targetRole: role, status: "processing", creditJobId: _id, content: base.content, facts: base.facts }, session);
    await addJob("reviewResume", { versionId: String(_id) }, { session });
  });
}

async function load(candidateId: string, versionId: string) {
  if (!isObjectId(versionId)) throw notFound();
  const doc = await ResumeVersion.findOne({ _id: versionId, candidateId, status: "ready" });
  if (!doc) throw notFound();
  return doc;
}

const rescore = (content: ResumeContent, role?: string) => overallScore(scoreSections(content, getRoleSkills(role)));

async function saveOrConflict(doc: { save(): Promise<unknown> }): Promise<void> {
  try {
    await doc.save();
  } catch (err) {
    if (err instanceof Error && err.name === "VersionError") throw new AppError(409, "CHANGED", "This resume changed in another tab. Refresh and try again.");
    throw err;
  }
}

/** An edit makes the old PDF wrong. The edit counts even if the file can't be removed: it then goes with the account. */
async function removePdf(key: string | undefined): Promise<void> {
  if (key) await deleteFile(key).catch((err: unknown) => logger.warn({ err }, "old resume PDF could not be deleted"));
}

export async function decideSuggestion(candidateId: string, versionId: string, sid: string, d: { action: "accept" | "reject" } | { action: "edit"; text: string }) {
  const doc = await load(candidateId, versionId);
  const s = doc.suggestions.find((x) => x.id === sid);
  if (!s) throw notFound();
  if (s.status !== "open") return { status: s.status, score: doc.score };
  const oldPdf = d.action === "reject" ? undefined : doc.pdf?.key;
  if (d.action === "reject") s.status = "rejected";
  else {
    const text = d.action === "edit" ? d.text : s.proposed;
    if (!replaceLine(doc.content, s.section, s.original, text)) throw new AppError(409, "CHANGED", "That line has already changed. Refresh to see the latest version.");
    if (d.action === "edit") {
      doc.facts.push(text);
      s.status = "edited";
    } else s.status = "accepted";
    doc.score = rescore(doc.content, doc.targetRole);
    doc.pdf = undefined; // the old export no longer matches
    doc.markModified("content");
  }
  doc.markModified("suggestions");
  await saveOrConflict(doc);
  await removePdf(oldPdf);
  return { status: s.status, score: doc.score };
}

/** Adds the candidate's own words to the matching section. The AI does not rewrite them here. */
export async function answerMissing(candidateId: string, versionId: string, missingId: string, answer: string): Promise<void> {
  const doc = await load(candidateId, versionId);
  const m = doc.missing.find((x) => x.id === missingId);
  if (!m) throw notFound();
  if (m.status === "answered") return;
  const c = doc.content;
  const text = answer.replace(/\s+/g, " ").trim();
  if (m.section === "summary") c.summary = `${c.summary} ${text}`.trim();
  else if (m.section === "skills") c.skills.push(...text.split(/\s*[,;]\s*/).filter(Boolean));
  else if (m.section === "education") c.education.push(text);
  else if (m.section === "projects") {
    const p = c.projects.find((x) => x.name && m.question.toLowerCase().includes(x.name.toLowerCase())) ?? c.projects[0];
    if (p) p.detail = `${p.detail.replace(/[.\s]+$/, "")}${p.detail ? ". " : ""}${text}`;
    else c.projects.push({ name: "", detail: text });
  } else {
    const quoted = m.question.match(/“(.+?)”/)?.[1];
    const e = c.experience.find((x) => quoted && x.bullets.some((b) => b.startsWith(quoted))) ?? c.experience[0];
    if (e) e.bullets.push(text);
    else throw new AppError(409, "NO_SECTION", "Add a job to your resume first, then try again.");
  }
  m.status = "answered";
  doc.facts.push(text);
  doc.score = rescore(c, doc.targetRole);
  const oldPdf = doc.pdf?.key;
  doc.pdf = undefined;
  doc.markModified("content");
  doc.markModified("missing");
  await saveOrConflict(doc);
  await removePdf(oldPdf);
}

export async function requestPdf(candidateId: string, versionId: string): Promise<void> {
  const doc = await load(candidateId, versionId);
  if (doc.pdf && doc.pdf.status !== "failed") return;
  // The name is saved first, so a repeated job writes the same file again instead of leaving one behind.
  await ResumeVersion.updateOne({ _id: doc._id, candidateId }, { $set: { pdf: { status: "processing", key: `exports/${candidateId}/${newId()}.pdf` } } });
  await removePdf(doc.pdf?.key);
  await addJob("makeResumePdf", { versionId });
}

export async function getPdf(candidateId: string, versionId: string) {
  const doc = await load(candidateId, versionId);
  if (doc.pdf?.status === "ready" && doc.pdf.key) return { status: "ready" as const, url: await getDownloadUrl(doc.pdf.key, `${doc.content.name || "resume"}-v${doc.number}.pdf`) };
  return { status: doc.pdf?.status ?? ("none" as const), message: doc.pdf?.failure ?? null };
}

export type ResumeView = {
  id: string; number: number; label: string; targetRole: string | null; status: string; failure: string | null; score: number; source: string;
  content: ResumeContent;
  sections: { key: SectionKey; score: number; note: string }[];
  suggestions: { id: string; section: SectionKey; original: string; proposed: string; reason: string }[];
  missing: { id: string; section: SectionKey; question: string; hint: string }[];
};

function toView(v: ResumeVersionDoc): ResumeView {
  const scores = scoreSections(v.content, getRoleSkills(v.targetRole));
  return {
    id: String(v._id), number: v.number, label: v.label, targetRole: v.targetRole ?? null, status: v.status, failure: v.failure ?? null, score: v.score, source: v.source,
    // Copied field by field, so only what the page needs is sent to the browser.
    content: {
      name: v.content.name, location: v.content.location, email: v.content.email, phone: v.content.phone, summary: v.content.summary,
      experience: v.content.experience.map((e) => ({ title: e.title, org: e.org, dates: e.dates, bullets: [...e.bullets] })),
      projects: v.content.projects.map((p) => ({ name: p.name, detail: p.detail })),
      skills: [...v.content.skills], education: [...v.content.education],
    },
    sections: SECTION_KEYS.map((key) => ({ key, score: scores[key], note: sectionNote(key, scores[key], v.suggestions, v.missing) })),
    suggestions: v.suggestions.filter((s) => s.status === "open").map(({ id, section, original, proposed, reason }) => ({ id, section, original, proposed, reason })),
    missing: v.missing.filter((m) => m.status === "open").map(({ id, section, question, hint }) => ({ id, section, question, hint })),
  };
}

export async function getVersion(candidateId: string, versionId: string): Promise<ResumeView | null> {
  if (!isObjectId(versionId)) return null;
  const v = await ResumeVersion.findOne({ _id: versionId, candidateId }).lean<ResumeVersionDoc>();
  return v ? toView(v) : null;
}

export async function listVersions(candidateId: string) {
  const rows = await ResumeVersion.find({ candidateId }).sort({ number: -1 }).select("number label status score").limit(50).lean();
  return rows.map((r) => ({ id: String(r._id), number: r.number, label: r.label, status: r.status, score: r.score }));
}

export async function findLatestResume(candidateId: string): Promise<ResumeVersionDoc | null> {
  return ResumeVersion.findOne({ candidateId, status: "ready" }).sort({ number: -1 }).lean<ResumeVersionDoc>();
}

export async function findRunningUpload(candidateId: string) {
  const r = await Resume.findOne({ candidateId, status: op({ $ne: "awaiting_upload" }) }).sort({ createdAt: -1 }).select("status failure").lean();
  return r && r.status !== "ready" ? { id: String(r._id), status: r.status, failure: r.failure ?? null } : null;
}
