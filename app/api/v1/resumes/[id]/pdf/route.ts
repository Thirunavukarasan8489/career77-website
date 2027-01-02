import { getPdf, requestPdf } from "@/modules/resume/resume.controller";
import { apiRoute } from "@/middleware/api-route";

/** Here `id` is a resume version. */
export const GET = apiRoute({ auth: "required" }, ({ session, params }) => getPdf(session.candidateId, params.id ?? ""));

export const POST = apiRoute({ auth: "required", limit: { key: "pdf", max: 10, windowSec: 60, by: "candidate" } }, async ({ session, params }) => {
  await requestPdf(session.candidateId, params.id ?? "");
  return getPdf(session.candidateId, params.id ?? "");
});
