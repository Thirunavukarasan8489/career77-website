import "server-only";
import { Types } from "mongoose";
import { withTransaction } from "@/config/database";
import { candidatePath } from "@/lib/site";
import { returnCredits, settleCredits } from "@/modules/credit/credit-ledger";
import { countAnsweredRounds } from "@/modules/interview/interview-rules";
import { Interview, type InterviewDoc } from "@/modules/interview/interview.model";
import { notify } from "@/modules/notification/notification.controller";
import { buildReport } from "@/modules/report/build-report";
import { Report } from "@/modules/report/report.model";
import { addJob } from "./job-queue";

export async function writeReport({ interviewId }: { interviewId: string }): Promise<void> {
  const i = await Interview.findById(interviewId).lean<InterviewDoc>();
  if (!i || i.status !== "processing") return;
  const report = await buildReport(i);
  const reportId = new Types.ObjectId();

  // Together and once: a second worker, or an account deleted in the meantime, leaves no report and no charge behind.
  const isSaved = await withTransaction(async (session) => {
    const res = await Interview.updateOne({ _id: i._id, status: "processing" }, { $set: { status: "complete", reportId } }, { session });
    if (!res.modifiedCount) return false;
    await Report.create([{ ...report, _id: reportId }], { session });
    await settleCredits({ jobId: i._id, usedCredits: countAnsweredRounds(i.turns) * i.creditsPerRound + i.creditsForReport }, session);
    await addJob("sendReportEmail", { interviewId }, { session });
    return true;
  });
  if (isSaved) await notify(String(i.candidateId), `Your ${i.role} report is ready.`, candidatePath(`/reports/${String(reportId)}`));
}

export async function onWriteReportFailed({ interviewId }: { interviewId: string }): Promise<void> {
  const i = await withTransaction(async (session) => {
    const failed = await Interview.findOneAndUpdate({ _id: interviewId, status: "processing" }, { $set: { status: "failed" } }, { session }).lean<InterviewDoc>();
    if (failed) await returnCredits(interviewId, session);
    return failed;
  });
  if (!i) return;
  await notify(String(i.candidateId), `We couldn't write your ${i.role} report. Your credits are back.`, candidatePath("/interviews"));
}
