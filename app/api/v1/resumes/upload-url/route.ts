import { uploadUrlSchema } from "@/modules/resume/resume.schema";
import { createUpload } from "@/modules/resume/resume.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", body: uploadUrlSchema, limit: { key: "upload", max: 10, windowSec: 3600, by: "user" } }, ({ session, body }) =>
  createUpload(session.userId, body),
);
