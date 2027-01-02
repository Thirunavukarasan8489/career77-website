import { z } from "zod";
import { confirmUpload, getResumeStatus } from "@/modules/resume/resume.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, ({ session, params }) => getResumeStatus(session.candidateId, params.id ?? ""));

/** The browser calls this once its upload to storage has finished. */
export const POST = route({ auth: "required", body: z.strictObject({}), limit: { key: "ai", max: 6, windowSec: 60, by: "candidate" } }, ({ session, params }) =>
  confirmUpload(session.candidateId, params.id ?? "", "first"),
);
