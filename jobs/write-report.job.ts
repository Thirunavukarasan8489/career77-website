import "server-only";
import { isDuplicateKey } from "@/config/database";
import { Interview, type InterviewDoc } from "@/modules/interview/interview.model";
import { Report } from "@/modules/report/report.model";
import { reverse, settle } from "@/modules/credit/credit.controller";
import { buildReport } from "@/modules/report/build-report";
import { notify } from "@/modules/notification/notification.controller";
import { addJob } from "./job-queue";
import { candidatePath } from "@/lib/site";

export async function writeReport({ interviewId }: { interviewId: string }): Promise<void> {
  const i = await Interview.findById(interviewId).lean<InterviewDoc>();
  if (!i || i.status !== "processing") return;

  let reportId = (await Report.findOne({ interviewId: i._id }).select("_id").lean())?._id;
  if (!reportId) {
    const data = await buildReport(i);
    try {
      reportId = (await Report.create(data))._id;
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      reportId = (await Report.findOne({ interviewId: i._id }).select("_id").lean())?._id;
    }
  }
  await settle(i.reservationId);
  const res = await Interview.updateOne({ _id: i._id, status: "processing" }, { $set: { status: "complete", reportId } });
  if (!res.modifiedCount) return;

  await notify(String(i.candidateId), `Your ${i.role} report is ready.`, candidatePath(`/reports/${String(reportId)}`));
  await addJob("sendReportEmail", { interviewId });
}

export async function onWriteReportFailed({ interviewId }: { interviewId: string }): Promise<void> {
  const i = await Interview.findOneAndUpdate({ _id: interviewId, status: "processing" }, { $set: { status: "failed" } }).lean<InterviewDoc>();
  if (!i) return;
  await reverse(i.reservationId, "report_failed");
  await notify(String(i.candidateId), `We couldn't write your ${i.role} report. Your credits are back.`, candidatePath("/interviews"));
}
