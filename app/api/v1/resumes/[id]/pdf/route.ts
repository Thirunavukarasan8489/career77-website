import { getPdf, requestPdf } from "@/modules/resume/resume.controller";
import { route } from "@/middleware/request-wrapper";

/** Here `id` is a resume version. */
export const GET = route({ auth: "required" }, ({ session, params }) => getPdf(session.candidateId, params.id ?? ""));

export const POST = route({ auth: "required", limit: { key: "pdf", max: 10, windowSec: 60, by: "candidate" } }, async ({ session, params }) => {
  await requestPdf(session.candidateId, params.id ?? "");
  return getPdf(session.candidateId, params.id ?? "");
});
