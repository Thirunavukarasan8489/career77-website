import { z } from "zod";

export const createInterviewSchema = z.strictObject({
  role: z.string().trim().min(2, "Choose a role.").max(60),
  level: z.enum(["fresher", "mid", "senior"]),
  mode: z.enum(["text", "voice"]),
  type: z.enum(["full", "hr"]).default("full"),
});

export const turnSchema = z.strictObject({
  turnId: z.string().min(1).max(40),
  answer: z.string().trim().min(1, "Write or say an answer first.").max(6000, "Use 6,000 characters or fewer."),
  spoken: z.boolean().default(false),
});

export const controlSchema = z.strictObject({ action: z.enum(["pause", "resume", "to_text"]) });
