import "server-only";
import { Resume, type ResumeDoc } from "@/modules/resume/resume.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { reverse } from "@/modules/credit/credit.controller";
import { notify } from "@/modules/notification/notification.controller";
import { checkResumeFile, readResumeText, ResumeFileError } from "@/modules/resume/resume-file";
import { parseResume } from "@/modules/resume/resume-parser";
import { addVersion } from "@/modules/resume/resume.controller";
import { readStoredFile } from "@/utils/storage";
import { addJob } from "./job-queue";
import { candidatePath } from "@/lib/site";

export async function readResume({ resumeId }: { resumeId: string }): Promise<void> {
  const doc = await Resume.findById(resumeId).lean<ResumeDoc>();
  if (!doc || doc.status !== "processing") return;

  // A retry after the version was saved continues from there.
  const existing = await ResumeVersion.findOne({ candidateId: doc.candidateId, reservationId: doc.reservationId }).select("_id").lean();
  let versionId = existing && String(existing._id);
  if (!versionId) {
    const kind = doc.storageKey.endsWith(".pdf") ? "pdf" : "docx";
    const file = await readStoredFile(doc.storageKey);
    checkResumeFile(file, kind);
    const content = await parseResume(await readResumeText(file, kind));
    if (!content.experience.length && !content.projects.length && !content.skills.length && !content.education.length) {
      throw new ResumeFileError("That doesn't look like a resume. Check the file and try again.");
    }
    const candidate = await Candidate.findById(doc.candidateId).select("targetRoleName").lean();
    versionId = await addVersion({
      candidateId: doc.candidateId, resumeId: doc._id, label: "Uploaded resume", targetRole: candidate?.targetRoleName, status: "processing", reservationId: doc.reservationId, content, facts: [],
    });
  }
  await addJob("reviewResume", { versionId });
}

export async function onReadResumeFailed({ resumeId }: { resumeId: string }, err: unknown): Promise<void> {
  const failure = err instanceof ResumeFileError ? err.publicMessage : "We couldn't read your resume.";
  const doc = await Resume.findOneAndUpdate({ _id: resumeId, status: "processing" }, { $set: { status: "failed", failure } }).lean<ResumeDoc>();
  if (!doc) return;
  if (doc.reservationId) await reverse(doc.reservationId, "resume_parse_failed");
  await notify(String(doc.candidateId), "We couldn't read your resume. Your credits are back.", candidatePath("/resume"));
}
