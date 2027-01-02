import "server-only";
import type { z } from "zod";
import { isDuplicateKey } from "@/config/database";
import { User, type UserDoc } from "@/modules/candidate/user.model";
import { clientEnv } from "@/lib/env.client";
import { candidatePath, safeNext } from "@/lib/site";
import { audit } from "@/modules/audit-log/audit-log.controller";
import { recordConsent } from "@/modules/candidate/consent";
import { sendEmail, sendSms } from "@/utils/email";
import { otpEmail, otpSms } from "@/modules/notification/message-templates";
import { AppError } from "@/utils/errors";
import { logger } from "@/config/logger";
import { clientIp, limitBy } from "@/middleware/rate-limit";
import { startFreePlan } from "@/modules/subscription/subscription.controller";
import { checkCode, clearCooldown, createChallenge, getChallenge, issueCode, type Challenge } from "./otp";
import { parseIdentifier, type sendOtpSchema } from "./auth.schema";
import { createSession, type Tokens } from "./session";
import { verifyTurnstile } from "@/middleware/captcha";

async function deliver(id: string, c: Challenge): Promise<void> {
  // Sends are limited per person as well as per address, whichever form they came from.
  await limitBy("otp-to", c.value, 3, 15 * 60);
  const code = await issueCode(id, c);
  try {
    if (c.channel === "email") await sendEmail({ to: c.value, ...otpEmail(code) });
    else await sendSms(c.value, otpSms(code));
  } catch (err) {
    await clearCooldown(c);
    logger.error({ err, channel: c.channel }, "otp delivery failed");
    throw new AppError(502, "OTP_NOT_SENT", "We couldn't send the code. Please try again in a moment.");
  }
}

/** The outcome is the same whether or not an account exists, so this cannot be used to look people up. */
export async function sendOtp(input: z.infer<typeof sendOtpSchema>, headers: Headers): Promise<string> {
  await verifyTurnstile(input.turnstileToken, clientIp(headers));
  const identifier = parseIdentifier(input.identifier);
  if (!identifier) throw new AppError(400, "INVALID_INPUT", "Enter a valid email or 10-digit mobile number.");
  if (identifier.channel === "sms" && clientEnv.NEXT_PUBLIC_SMS_LOGIN !== "on") {
    throw new AppError(400, "SMS_OFF", "Mobile sign-in isn't available yet. Please use your email.");
  }
  const challenge: Challenge = {
    ...identifier,
    mode: input.mode,
    name: input.mode === "signup" ? input.name : undefined,
    aiConsent: input.mode === "signup" && input.aiConsent,
    voiceConsent: input.mode === "signup" && input.voiceConsent,
    next: input.next ? safeNext(input.next) : undefined,
  };
  const id = await createChallenge(challenge);
  await deliver(id, challenge);
  return id;
}

export async function resendOtp(challengeId: string | undefined): Promise<void> {
  const c = await getChallenge(challengeId);
  if (!c || !challengeId) throw new AppError(400, "OTP_EXPIRED", "Please start again from the sign-in page.");
  await deliver(challengeId, c);
}

export async function verifyOtp(challengeId: string | undefined, code: string, device: string): Promise<{ tokens: Required<Tokens>; next: string }> {
  const c = await getChallenge(challengeId);
  if (!c || !challengeId) throw new AppError(400, "OTP_EXPIRED", "That code has expired. Please start again from the sign-in page.");
  await checkCode(challengeId, c, code);

  const user = await findOrCreate(c);
  const tokens = await createSession(user, device);
  await audit("auth.login", String(user._id), { channel: c.channel });
  return { tokens, next: user.onboardedAt ? safeNext(c.next) : candidatePath("/onboarding") };
}

async function findOrCreate(c: Challenge): Promise<UserDoc> {
  const filter = c.channel === "email" ? { email: c.value } : { phone: c.value };
  const existing = await User.findOne({ ...filter, deletedAt: null }).lean<UserDoc>();
  if (existing) return existing;

  try {
    const created = await User.create({ ...filter, name: c.name ?? "Candidate" });
    const userId = String(created._id);
    if (c.mode === "signup") {
      await recordConsent(userId, "ai_processing", c.aiConsent, "signup");
      await recordConsent(userId, "voice_recording", c.voiceConsent, "signup");
    }
    await startFreePlan(userId);
    await audit("auth.signup", userId, { channel: c.channel });
    return created.toObject<UserDoc>();
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    const raced = await User.findOne({ ...filter, deletedAt: null }).lean<UserDoc>();
    if (!raced) throw err;
    return raced;
  }
}
