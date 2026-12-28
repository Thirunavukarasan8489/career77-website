import "server-only";
import { connectMongo } from "@/db/mongo";
import { ResumeFileError } from "@/server/resume/parser";
import { sendEmail } from "@/server/notification/email";
import { PdfTextError } from "@/server/shared/pdf";
import { failReport, interviewReport } from "./processors/interviewReport";
import { invoice } from "./processors/invoice";
import { maintenance } from "./processors/maintenance";
import { failPdf, pdfExport } from "./processors/pdfExport";
import { failAnalyse, resumeAnalyse } from "./processors/resumeAnalyse";
import { failParse, resumeParse } from "./processors/resumeParse";
import type { JobName, Jobs } from "./queues";

type Handler<N extends JobName> = { run: (p: Jobs[N]) => Promise<unknown>; fail?: (p: Jobs[N], err: unknown) => Promise<unknown> };

const handlers: { [N in JobName]: Handler<N> } = {
  resumeParse: { run: resumeParse, fail: failParse },
  resumeAnalyse: { run: resumeAnalyse, fail: failAnalyse },
  interviewReport: { run: interviewReport, fail: failReport },
  pdfExport: { run: pdfExport, fail: failPdf },
  email: { run: sendEmail },
  invoice: { run: invoice },
  maintenance: { run: maintenance },
};

/** Trying again cannot help when the candidate's file is the problem. */
export const isPermanent = (err: unknown) => err instanceof ResumeFileError || err instanceof PdfTextError;

export async function runJob<N extends JobName>(name: N, payload: Jobs[N]): Promise<void> {
  await connectMongo();
  await (handlers[name] as Handler<N>).run(payload);
}

/** Runs once, after the last try. This is where held credits go back to the candidate. */
export async function failJob<N extends JobName>(name: N, payload: Jobs[N], err: unknown): Promise<void> {
  await connectMongo();
  await (handlers[name] as Handler<N>).fail?.(payload, err);
}
