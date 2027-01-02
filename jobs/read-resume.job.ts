import "server-only";
import { Resume, type ResumeDoc } from "@/modules/resume/resume.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { withTransaction } from "@/config/database";
import { returnCredits } from "@/modules/credit/credit-ledger";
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

  // The version and its job are saved together. So when the version is there, the next job is on its way.
  if (await ResumeVersion.exists({ candidateId: doc.candidateId, creditJobId: doc._id })) return;

  const kind = doc.storageKey.endsWith(".pdf") ? "pdf" : "docx";
  const file = await readStoredFile(doc.storageKey);
  checkResumeFile(file, kind);
  const content = await parseResume(await readResumeText(file, kind));
  if (!content.experience.length && !content.projects.length && !content.skills.length && !content.education.length) {
    throw new ResumeFileError("That doesn't look like a resume. Check the file and try again.");
  }
  const candidate = await Candidate.findById(doc.candidateId).select("targetRoleName").lean();
  await withTransaction(async (session) => {
    // Changes `updatedAt`. When the account was deleted in the meantime, nothing is saved.
    const upload = await Resume.updateOne({ _id: doc._id, status: "processing" }, { $set: { status: "processing" } }, { session });
    if (!upload.matchedCount) return;
    const versionId = await addVersion(
      { candidateId: doc.candidateId, resumeId: doc._id, label: "Uploaded resume", targetRole: candidate?.targetRoleName, status: "processing", creditJobId: doc._id, content, facts: [] },
      session,
    );
    await addJob("reviewResume", { versionId }, { session });
  });
}

export async function onReadResumeFailed({ resumeId }: { resumeId: string }, err: unknown): Promise<void> {
  const failure = err instanceof ResumeFileError ? err.publicMessage : "We couldn't read your resume.";
  const doc = await withTransaction(async (session) => {
    const failed = await Resume.findOneAndUpdate({ _id: resumeId, status: "processing" }, { $set: { status: "failed", failure } }, { session }).lean<ResumeDoc>();
    if (failed) await returnCredits(resumeId, session);
    return failed;
  });
  if (!doc) return;
  await notify(String(doc.candidateId), "We couldn't read your resume. Your credits are back.", candidatePath("/resume"));
}
