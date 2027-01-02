import { z } from "zod";
import { nameSchema } from "@/modules/auth/auth.schema";

export const LEVELS = [
  { value: "fresher", label: "Fresher" },
  { value: "mid", label: "Mid level" },
  { value: "senior", label: "Senior" },
] as const;

const role = z.string().trim().min(2, "Choose a role.").max(60, "Use 60 characters or fewer.");
const level = z.enum(["fresher", "mid", "senior"], "Choose your level.");
const checkbox = z.literal("on").optional().transform((v) => v === "on");

export const onboardingSchema = z.strictObject({ name: nameSchema, targetRole: role, level, ai: checkbox, voice: checkbox });
export const profileSchema = z.strictObject({ name: nameSchema, targetRole: role, level });
export const consentSchema = z.strictObject({ kind: z.enum(["ai_processing", "voice_recording"]), granted: z.boolean() });
export const deleteSchema = z.strictObject({ confirm: z.literal("DELETE", "Type DELETE to confirm.") });
