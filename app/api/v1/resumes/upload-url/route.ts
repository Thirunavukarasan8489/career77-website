import { uploadUrlSchema } from "@/modules/resume/resume.schema";
import { createUpload } from "@/modules/resume/resume.controller";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "required", body: uploadUrlSchema, limit: { key: "upload", max: 10, windowSec: 3600, by: "candidate" } }, ({ session, body }) =>
  createUpload(session.candidateId, body),
);
