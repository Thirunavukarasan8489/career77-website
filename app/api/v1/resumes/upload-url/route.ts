import { uploadUrlSchema } from "@/server/resume/schemas";
import { createUpload } from "@/server/resume/service";
import { route } from "@/server/shared/route";

export const POST = route({ auth: "required", body: uploadUrlSchema, limit: { key: "upload", max: 10, windowSec: 3600, by: "user" } }, ({ session, body }) =>
  createUpload(session.userId, body),
);
