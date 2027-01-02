import { z } from "zod";

/** Shared by the browser form and the API. Keep this file free of server-only imports. */
const PHONE = /^(?:\+?91|0)?[6-9]\d{9}$/;

export type Identifier = { channel: "email" | "sms"; value: string };

export function parseIdentifier(raw: string): Identifier | null {
  const v = raw.trim();
  if (v.includes("@")) {
    const email = z.email().max(254).safeParse(v.toLowerCase());
    return email.success ? { channel: "email", value: email.data } : null;
  }
  const digits = v.replace(/[\s()-]/g, "");
  return PHONE.test(digits) ? { channel: "sms", value: `+91${digits.slice(-10)}` } : null;
}

export const nameSchema = z.string().trim().min(2, "Enter your name.").max(80, "Use 80 characters or fewer.");

export const sendOtpSchema = z
  .strictObject({
    mode: z.enum(["signup", "login"]),
    name: z.string().trim().max(80, "Use 80 characters or fewer.").optional(),
    identifier: z.string().trim().min(1, "Enter your email or mobile number.").max(254),
    aiConsent: z.boolean().default(false),
    voiceConsent: z.boolean().default(false),
    next: z.string().max(512).optional(),
    turnstileToken: z.string().max(4096).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "signup" && !nameSchema.safeParse(v.name ?? "").success) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter your name." });
    if (v.identifier && !parseIdentifier(v.identifier)) ctx.addIssue({ code: "custom", path: ["identifier"], message: "Enter a valid email or 10-digit mobile number." });
  });

export const verifyOtpSchema = z.strictObject({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") });
