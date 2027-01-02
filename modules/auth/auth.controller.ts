import "server-only";
import type { ClientSession } from "mongoose";
import type { z } from "zod";
import { isDuplicateKey, withTransaction } from "@/config/database";
import { buildSearchWords, Candidate, type CandidateDoc } from "@/modules/candidate/candidate.model";
import { clientEnv } from "@/lib/env.client";
import { candidatePath, safeNext } from "@/lib/site";
import { recordActivity } from "@/modules/activity-log/activity-log.controller";
import { recordConsent } from "@/modules/candidate/consent";
import { sendEmail, sendSms } from "@/utils/email";
import { otpEmail, otpSms } from "@/modules/notification/message-templates";
import { AppError } from "@/utils/errors";
import { logger } from "@/config/logger";
import { clientIp, visitorAddress } from "@/middleware/rate-limit";
import { clearBalanceCache } from "@/modules/credit/credit.controller";
import { startFreePlan } from "@/modules/subscription/subscription.controller";
import { checkCode, clearWait, createChallenge, getChallenge, isKnownDevice, issueCode, limitCodes, makeDeviceMark, type Challenge } from "./otp";
import { parseIdentifier, type sendOtpSchema } from "./auth.schema";
import { createSession, type Tokens } from "./session";
import { verifyTurnstile } from "@/middleware/captcha";

async function deliver(id: string, c: Challenge, headers: Headers): Promise<void> {
  const address = visitorAddress(headers);
  await limitCodes(c, address);
  const code = await issueCode(id);
  try {
    if (c.channel === "email") await sendEmail({ to: c.value, ...otpEmail(code) });
    else await sendSms(c.value, otpSms(code));
  } catch (err) {
    await clearWait(c, address);
    logger.error({ err, channel: c.channel }, "otp delivery failed");
    throw new AppError(502, "OTP_NOT_SENT", "We couldn't send the code. Please try again in a moment.");
  }
}

/** The outcome is the same whether or not an account exists, so this cannot be used to look people up. */
export async function sendOtp(input: z.infer<typeof sendOtpSchema>, headers: Headers, deviceMark?: string): Promise<string> {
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
    isKnownDevice: isKnownDevice(identifier.value, deviceMark),
  };
  const id = await createChallenge(challenge);
  await deliver(id, challenge, headers);
  return id;
}

export async function resendOtp(challengeId: string | undefined, headers: Headers): Promise<void> {
  const c = await getChallenge(challengeId);
  if (!c || !challengeId) throw new AppError(400, "OTP_EXPIRED", "Please start again from the sign-in page.");
  await deliver(challengeId, c, headers);
}

export async function verifyOtp(challengeId: string | undefined, code: string, device: string): Promise<{ tokens: Tokens; next: string; deviceMark: string }> {
  const c = await getChallenge(challengeId);
  if (!c || !challengeId) throw new AppError(400, "OTP_EXPIRED", "That code has expired. Please start again from the sign-in page.");
  await checkCode(challengeId, code);

  const candidate = await findOrCreate(c);
  const tokens = await createSession(candidate, device);
  await recordActivity("auth.login", String(candidate._id), { channel: c.channel });
  return { tokens, next: candidate.onboardedAt ? safeNext(c.next) : candidatePath("/onboarding"), deviceMark: makeDeviceMark(c.value) };
}

async function findOrCreate(c: Challenge): Promise<CandidateDoc> {
  const find = () => Candidate.findOne(c.channel === "email" ? { email: c.value } : { phone: c.value }).lean<CandidateDoc>();
  const existing = await find();
  if (existing) return existing.isEmailVerified || c.channel !== "email" ? existing : confirmEmail(existing, c);
  if (c.channel !== "email") throw new AppError(400, "EMAIL_REQUIRED", "Please sign up with your email first.");
  try {
    return await createCandidate(c);
  } catch (err) {
    // Two sign-ups at the same moment: the second one uses the account of the first.
    const other = isDuplicateKey(err) ? await find() : null;
    if (!other) throw err;
    return other;
  }
}

async function saveSignUpConsents(candidateId: string, c: Challenge, session?: ClientSession): Promise<void> {
  if (c.mode !== "signup") return;
  await recordConsent(candidateId, "ai_processing", c.aiConsent, "sign_up", session);
  await recordConsent(candidateId, "voice_recording", c.voiceConsent, "sign_up", session);
}

/** The account, its consents and its free credits are saved together or not at all. */
async function createCandidate(c: Challenge): Promise<CandidateDoc> {
  const name = c.name ?? "Candidate";
  const created = await withTransaction(async (session) => {
    const [doc] = await Candidate.create(
      [{ name, email: c.value, isEmailVerified: true, searchWords: buildSearchWords(name, c.value), accountType: "professional", lastActiveAt: new Date() }],
      { session },
    );
    if (!doc) throw new Error("account not created");
    await saveSignUpConsents(String(doc._id), c, session);
    await startFreePlan(String(doc._id), session);
    return doc.toObject<CandidateDoc>();
  });
  await clearBalanceCache(String(created._id));
  await recordActivity("auth.signup", String(created._id), { channel: c.channel });
  return created;
}

/** The first sign-in to an account that an admin added. It has its credits already, so it gets none here. */
async function confirmEmail(candidate: CandidateDoc, c: Challenge): Promise<CandidateDoc> {
  const candidateId = String(candidate._id);
  await withTransaction(async (session) => {
    const res = await Candidate.updateOne({ _id: candidate._id, isEmailVerified: false }, { $set: { isEmailVerified: true } }, { session });
    if (res.modifiedCount) await saveSignUpConsents(candidateId, c, session);
  });
  await recordActivity("auth.email_confirmed", candidateId);
  return { ...candidate, isEmailVerified: true };
}
