import "server-only";
import { ResumeFileError } from "@/modules/resume/resume-file";
import { PdfTextError } from "@/utils/pdf";
import { cleanUp } from "./clean-up.job";
import type { JobName, Jobs } from "./job-queue";
import { makeReceipt } from "./make-receipt.job";
import { makeResumePdf, onMakeResumePdfFailed } from "./make-resume-pdf.job";
import { onReadResumeFailed, readResume } from "./read-resume.job";
import { onReviewResumeFailed, reviewResumeVersion } from "./review-resume.job";
import { sendContactEmail } from "./send-contact-email.job";
import { sendReportEmail } from "./send-report-email.job";
import { onWriteReportFailed, writeReport } from "./write-report.job";

type Handler<N extends JobName> = { run: (payload: Jobs[N]) => Promise<unknown>; onFailed?: (payload: Jobs[N], err: unknown) => Promise<unknown> };

const handlers: { [N in JobName]: Handler<N> } = {
  readResume: { run: readResume, onFailed: onReadResumeFailed },
  reviewResume: { run: reviewResumeVersion, onFailed: onReviewResumeFailed },
  makeResumePdf: { run: makeResumePdf, onFailed: onMakeResumePdfFailed },
  writeReport: { run: writeReport, onFailed: onWriteReportFailed },
  sendReportEmail: { run: sendReportEmail },
  makeReceipt: { run: makeReceipt },
  sendContactEmail: { run: sendContactEmail },
  cleanUp: { run: cleanUp },
};

const findHandler = (name: JobName) => {
  const handler = handlers[name] as Handler<JobName> | undefined;
  if (!handler) throw new Error("no handler for this job");
  return handler;
};

/** Trying again cannot help when the candidate's file is the problem. */
export const isPermanentError = (err: unknown) => err instanceof ResumeFileError || err instanceof PdfTextError;

export async function handleJob(name: JobName, payload: object): Promise<void> {
  await findHandler(name).run(payload as never);
}

/** Runs after the last try. This is where held credits go back to the candidate. */
export async function handleFailedJob(name: JobName, payload: object, err: unknown): Promise<void> {
  await (handlers[name] as Handler<JobName> | undefined)?.onFailed?.(payload as never, err);
}
