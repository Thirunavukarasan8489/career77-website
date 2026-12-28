import { z } from "zod";
import { createInterviewSchema } from "@/server/interview/schemas";
import { createInterview } from "@/server/interview/service";
import { AppError } from "@/server/shared/errors";
import { route } from "@/server/shared/route";

export const POST = route({ auth: "required", body: createInterviewSchema, limit: { key: "ai", max: 6, windowSec: 60, by: "user" } }, ({ req, session, body }) => {
  const key = z.uuid().safeParse(req.headers.get("idempotency-key"));
  if (!key.success) throw new AppError(400, "IDEMPOTENCY_KEY", "Please refresh the page and try again.");
  return createInterview(session.userId, body, key.data);
});
