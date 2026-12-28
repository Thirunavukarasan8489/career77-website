import "server-only";
import { Resume } from "@/db/models/resume";
import { ResumeVersion, type ResumeVersionDoc } from "@/db/models/resumeVersion";
import { reverse, settle } from "@/server/credits/service";
import { notify } from "@/server/notification/service";
import { reviewResume } from "@/server/resume/review";
import { overallScore, scoreSections } from "@/server/resume/scoring";
import { roleSkills } from "@/server/skills/roles";

export async function resumeAnalyse({ versionId }: { versionId: string }): Promise<void> {
  const v = await ResumeVersion.findById(versionId).lean<ResumeVersionDoc>();
  if (!v || v.status === "failed") return;
  if (v.status === "processing") {
    const review = await reviewResume(v.content, v.facts, v.targetRole);
    const score = overallScore(scoreSections(v.content, roleSkills(v.targetRole)));
    const res = await ResumeVersion.updateOne({ _id: v._id, status: "processing" }, { $set: { ...review, score, status: "ready" } });
    if (res.modifiedCount) await notify(String(v.userId), `Resume version ${v.number} is ready. It scored ${score}.`, `/resume/${versionId}`);
  }
  await Resume.updateOne({ _id: v.resumeId, status: "processing" }, { $set: { status: "ready" } });
  if (v.reservationId) await settle(v.reservationId);
}

export async function failAnalyse({ versionId }: { versionId: string }): Promise<void> {
  const failure = "We couldn't finish the review.";
  const v = await ResumeVersion.findOneAndUpdate({ _id: versionId, status: "processing" }, { $set: { status: "failed", failure } }).lean<ResumeVersionDoc>();
  if (!v) return;
  await Resume.updateOne({ _id: v.resumeId, status: "processing" }, { $set: { status: "failed", failure } });
  if (v.reservationId) await reverse(v.reservationId, "resume_analysis_failed");
  await notify(String(v.userId), "We couldn't finish your resume review. Your credits are back.", "/resume");
}
