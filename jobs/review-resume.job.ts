import "server-only";
import { Resume } from "@/modules/resume/resume.model";
import { ResumeVersion, type ResumeVersionDoc } from "@/modules/resume/resume-version.model";
import { reverse, settle } from "@/modules/credit/credit.controller";
import { notify } from "@/modules/notification/notification.controller";
import { reviewResume } from "@/modules/resume/resume-review";
import { overallScore, scoreSections } from "@/modules/resume/resume-score";
import { getRoleSkills } from "@/modules/skill/target-roles";
import { candidatePath } from "@/lib/site";

export async function reviewResumeVersion({ versionId }: { versionId: string }): Promise<void> {
  const v = await ResumeVersion.findById(versionId).lean<ResumeVersionDoc>();
  if (!v || v.status === "failed") return;
  if (v.status === "processing") {
    const review = await reviewResume(v.content, v.facts, v.targetRole);
    const score = overallScore(scoreSections(v.content, getRoleSkills(v.targetRole)));
    const res = await ResumeVersion.updateOne({ _id: v._id, status: "processing" }, { $set: { ...review, score, status: "ready" } });
    if (res.modifiedCount) await notify(String(v.candidateId), `Resume version ${v.number} is ready. It scored ${score}.`, candidatePath(`/resume/${versionId}`));
  }
  await Resume.updateOne({ _id: v.resumeId, status: "processing" }, { $set: { status: "ready" } });
  if (v.reservationId) await settle(v.reservationId);
}

export async function onReviewResumeFailed({ versionId }: { versionId: string }): Promise<void> {
  const failure = "We couldn't finish the review.";
  const v = await ResumeVersion.findOneAndUpdate({ _id: versionId, status: "processing" }, { $set: { status: "failed", failure } }).lean<ResumeVersionDoc>();
  if (!v) return;
  await Resume.updateOne({ _id: v.resumeId, status: "processing" }, { $set: { status: "failed", failure } });
  if (v.reservationId) await reverse(v.reservationId, "resume_analysis_failed");
  await notify(String(v.candidateId), "We couldn't finish your resume review. Your credits are back.", candidatePath("/resume"));
}
