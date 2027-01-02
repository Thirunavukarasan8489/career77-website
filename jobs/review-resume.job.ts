import "server-only";
import type { ClientSession } from "mongoose";
import { Resume, type ResumeDoc } from "@/modules/resume/resume.model";
import { ResumeVersion, type ResumeVersionDoc } from "@/modules/resume/resume-version.model";
import { withTransaction } from "@/config/database";
import { returnCredits, settleCredits } from "@/modules/credit/credit-ledger";
import type { Id } from "@/utils/define-model";
import { notify } from "@/modules/notification/notification.controller";
import { reviewResume } from "@/modules/resume/resume-review";
import { overallScore, scoreSections } from "@/modules/resume/resume-score";
import { getRoleSkills } from "@/modules/skill/target-roles";
import { candidatePath } from "@/lib/site";

export async function reviewResumeVersion({ versionId }: { versionId: string }): Promise<void> {
  const v = await ResumeVersion.findById(versionId).lean<ResumeVersionDoc>();
  if (!v || v.status !== "processing") return;
  const review = await reviewResume(v.content, v.facts, v.targetRole);
  const score = overallScore(scoreSections(v.content, getRoleSkills(v.targetRole)));
  const isSaved = await closeReview(v, { ...review, score, status: "ready" }, { status: "ready" }, (jobId, session) => settleCredits({ jobId, usedCredits: Infinity }, session));
  if (isSaved) await notify(String(v.candidateId), `Resume version ${v.number} is ready. It scored ${score}.`, candidatePath(`/resume/${versionId}`));
}

/** The result, the state of the upload and the credits are saved together, once. */
async function closeReview(
  v: ResumeVersionDoc,
  version: Partial<ResumeVersionDoc>,
  upload: Partial<ResumeDoc>,
  closeCredits: (jobId: Id, session: ClientSession) => Promise<boolean>,
): Promise<boolean> {
  return withTransaction(async (session) => {
    const res = await ResumeVersion.updateOne({ _id: v._id, status: "processing" }, { $set: version }, { session });
    if (!res.modifiedCount) return false;
    await Resume.updateOne({ _id: v.resumeId, status: "processing" }, { $set: upload }, { session });
    if (v.creditJobId) await closeCredits(v.creditJobId, session);
    return true;
  });
}

export async function onReviewResumeFailed({ versionId }: { versionId: string }): Promise<void> {
  const failure = "We couldn't finish the review.";
  const v = await ResumeVersion.findById(versionId).lean<ResumeVersionDoc>();
  if (!v || !(await closeReview(v, { status: "failed", failure }, { status: "failed", failure }, returnCredits))) return;
  await notify(String(v.candidateId), "We couldn't finish your resume review. Your credits are back.", candidatePath("/resume"));
}
