import { z } from "zod";

// Shared by the browser form and the API. Keep this file free of server-only imports.

export const nameSchema = z.string().trim().min(2, "Enter your name.").max(80, "Use 80 characters or fewer.");

export const sendOtpSchema = z
  .strictObject({
    mode: z.enum(["signup", "login"]),
    name: z.string().trim().max(80, "Use 80 characters or fewer.").optional(),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email.")),
    aiConsent: z.boolean().default(false),
    voiceConsent: z.boolean().default(false),
    next: z.string().max(512).optional(),
    turnstileToken: z.string().max(4096).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "signup" && !nameSchema.safeParse(v.name ?? "").success) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter your name." });
  });

export const verifyOtpSchema = z.strictObject({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") });
