import { z } from "zod";
import { nameSchema } from "@/modules/auth/auth.schema";

/** Shared by the browser forms and the API. Keep this file free of server-only imports. */
export const LEVELS = [
  { value: "fresher", label: "Fresher" },
  { value: "mid", label: "Mid level" },
  { value: "senior", label: "Senior" },
] as const;
export type Level = (typeof LEVELS)[number]["value"];

export const ACCOUNT_TYPES = [
  { value: "student", label: "Student" },
  { value: "professional", label: "Professional" },
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number]["value"];

export const profileSchema = z.strictObject({
  name: nameSchema,
  accountType: z.enum(["student", "professional"], "Choose one."),
  targetRoleName: z.string().trim().min(2, "Choose a role.").max(60, "Use 60 characters or fewer."),
  level: z.enum(["fresher", "mid", "senior"], "Choose your level."),
});
export const onboardingSchema = profileSchema.extend({ ai: z.boolean(), voice: z.boolean() });
export const consentSchema = z.strictObject({ type: z.enum(["ai_processing", "voice_recording"]), isGranted: z.boolean() });
export const deleteSchema = z.strictObject({ confirm: z.literal("DELETE", "Type DELETE to confirm.") });
