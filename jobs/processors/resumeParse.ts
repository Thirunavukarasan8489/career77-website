import "server-only";
import { Resume, type ResumeDoc } from "@/db/models/resume";
import { ResumeVersion } from "@/db/models/resumeVersion";
import { User } from "@/db/models/user";
import { reverse } from "@/server/credits/service";
import { notify } from "@/server/notification/service";
import { checkFile, extractText, ResumeFileError } from "@/server/resume/file";
import { parseResume } from "@/server/resume/parser";
import { addVersion } from "@/server/resume/service";
import { readObject } from "@/server/storage/service";
import { enqueue } from "../queues";

export async function resumeParse({ resumeId }: { resumeId: string }): Promise<void> {
  const doc = await Resume.findById(resumeId).lean<ResumeDoc>();
  if (!doc || doc.status !== "processing") return;

  // A retry after the version was saved continues from there.
  const existing = await ResumeVersion.findOne({ userId: doc.userId, reservationId: doc.reservationId }).select("_id").lean();
  let versionId = existing && String(existing._id);
  if (!versionId) {
    const kind = doc.storageKey.endsWith(".pdf") ? "pdf" : "docx";
    const file = await readObject(doc.storageKey);
    checkFile(file, kind);
    const content = await parseResume(await extractText(file, kind));
    if (!content.experience.length && !content.projects.length && !content.skills.length && !content.education.length) {
      throw new ResumeFileError("That doesn't look like a resume. Check the file and try again.");
    }
    const user = await User.findById(doc.userId).select("targetRole").lean();
    versionId = await addVersion({
      userId: doc.userId, resumeId: doc._id, label: "Uploaded resume", targetRole: user?.targetRole, status: "processing", reservationId: doc.reservationId, content, facts: [],
    });
  }
  await enqueue("resumeAnalyse", { versionId });
}

export async function failParse({ resumeId }: { resumeId: string }, err: unknown): Promise<void> {
  const failure = err instanceof ResumeFileError ? err.publicMessage : "We couldn't read your resume.";
  const doc = await Resume.findOneAndUpdate({ _id: resumeId, status: "processing" }, { $set: { status: "failed", failure } }).lean<ResumeDoc>();
  if (!doc) return;
  if (doc.reservationId) await reverse(doc.reservationId, "resume_parse_failed");
  await notify(String(doc.userId), "We couldn't read your resume. Your credits are back.", "/resume");
}
