import { z } from "zod";
import { createInterviewSchema } from "@/modules/interview/interview.schema";
import { createInterview } from "@/modules/interview/interview.controller";
import { AppError } from "@/utils/errors";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", body: createInterviewSchema, limit: { key: "ai", max: 6, windowSec: 60, by: "candidate" } }, ({ req, session, body }) => {
  const key = z.uuid().safeParse(req.headers.get("idempotency-key"));
  if (!key.success) throw new AppError(400, "IDEMPOTENCY_KEY", "Please refresh the page and try again.");
  return createInterview(session.candidateId, body, key.data);
});
