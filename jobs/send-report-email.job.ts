import "server-only";
import { env } from "@/config/env";
import { candidatePath } from "@/lib/site";
import { Candidate } from "@/modules/candidate/candidate.model";
import { Interview } from "@/modules/interview/interview.model";
import { reportReadyEmail } from "@/modules/notification/message-templates";
import { sendEmail } from "@/utils/email";

export async function sendReportEmail({ interviewId }: { interviewId: string }): Promise<void> {
  const interview = await Interview.findById(interviewId).select("candidateId role reportId").lean();
  if (!interview?.reportId) return;
  const candidate = await Candidate.findById(interview.candidateId).select("email name status").lean();
  if (!candidate || candidate.status === "deleted") return;
  const url = `${env.SITE_URL}${candidatePath(`/reports/${String(interview.reportId)}`)}`;
  await sendEmail({ to: candidate.email, ...reportReadyEmail(candidate.name, interview.role, url) });
}
