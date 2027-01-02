import "server-only";
import { randomInt } from "node:crypto";
import { env } from "@/config/env";
import { limitRequests } from "@/middleware/rate-limit";
import { AppError } from "@/utils/errors";
import { hmac, randomToken, safeEqual, sha256 } from "@/utils/ids";
import { addToCount, deleteValues, getSecondsLeft, getValue, saveValue, saveValueOnce, takeValue } from "@/utils/temporary-values";
import type { Identifier } from "./auth.schema";

const CODE_TTL_SEC = 5 * 60;
export const RESEND_COOLDOWN_SEC = 60;
const CHALLENGE_TTL_SEC = 30 * 60;
const MAX_ATTEMPTS = 5;
const DAY_SEC = 24 * 60 * 60;
/** Codes a day for one email: from one place, and from everywhere together. */
const MAX_CODES_FROM_ONE_PLACE = 10;
const MAX_CODES_FOR_ONE_EMAIL = 30;

/** What the candidate typed on the sign-up form. It is kept until the code is verified. */
export type Challenge = Identifier & { mode: "signup" | "login"; name?: string; aiConsent: boolean; voiceConsent: boolean; next?: string; isKnownDevice?: boolean };

const who = (value: string) => sha256(value).slice(0, 32);
const codeKey = (id: string) => `otp:code:${id}`;
const triesKey = (id: string) => `otp:tries:${id}`;
const challengeKey = (id: string) => `otp:challenge:${id}`;
const waitKey = (value: string, place: string) => `otp:wait:${who(`${value}|${place}`)}`;

/** Says that someone signed in with this email or number here before. Only our server can make it. */
export const makeDeviceMark = (value: string) => hmac(env.OTP_PEPPER, `device:${value}`);
export const isKnownDevice = (value: string, mark: string | undefined) => Boolean(mark && safeEqual(mark, makeDeviceMark(value)));

export async function createChallenge(c: Challenge): Promise<string> {
  const id = randomToken(24);
  await saveValue(challengeKey(id), JSON.stringify(c), CHALLENGE_TTL_SEC);
  return id;
}

export async function getChallenge(id: string | undefined): Promise<Challenge | null> {
  if (!id || !/^[\w-]{32}$/.test(id)) return null;
  const raw = await getValue(challengeKey(id));
  return raw ? (JSON.parse(raw) as Challenge) : null;
}

/**
 * Limits how often a code is sent. The wait and the daily number count for one place, so a stranger who knows the
 * email can't use them up for its owner. A browser that the owner has used before is a place of its own.
 */
export async function limitCodes(c: Challenge, address: string): Promise<void> {
  const place = c.isKnownDevice ? "known" : address;
  if (!(await saveValueOnce(waitKey(c.value, place), "1", RESEND_COOLDOWN_SEC))) {
    const left = Math.max(1, await getSecondsLeft(waitKey(c.value, place)));
    throw new AppError(429, "OTP_COOLDOWN", `Please wait ${left} seconds before asking for another code.`, left);
  }
  await limitRequests("otp-place", `${c.value}|${place}`, MAX_CODES_FROM_ONE_PLACE, DAY_SEC);
  if (!c.isKnownDevice) await limitRequests("otp-to", c.value, MAX_CODES_FOR_ONE_EMAIL, DAY_SEC);
}

/** If sending failed, let the candidate ask again straight away. */
export const clearCodeWait = (c: Challenge, address: string) => deleteValues(waitKey(c.value, c.isKnownDevice ? "known" : address));

/** Makes a new code for a challenge. The code is returned once for sending and stored only as an HMAC. */
export async function createCode(id: string): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await saveValue(codeKey(id), hmac(env.OTP_PEPPER, `${id}:${code}`), CODE_TTL_SEC);
  await deleteValues(triesKey(id));
  return code;
}

/** Wrong codes end only this code, never the sign-in of the email, because anyone can type someone else's email. */
export async function checkCode(id: string, code: string): Promise<void> {
  const stored = await getValue(codeKey(id));
  if (!stored) throw new AppError(400, "OTP_EXPIRED", "That code no longer works. Ask for a new one.");
  // Count the try before comparing, so parallel guesses cannot get past the limit.
  const { count } = await addToCount(triesKey(id), CODE_TTL_SEC);

  const ok = count <= MAX_ATTEMPTS && safeEqual(stored, hmac(env.OTP_PEPPER, `${id}:${code}`));
  // takeValue() makes the code single-use even when two correct requests arrive together.
  if (ok && (await takeValue(codeKey(id)))) {
    await deleteValues(triesKey(id), challengeKey(id));
    return;
  }
  if (count >= MAX_ATTEMPTS) {
    await deleteValues(codeKey(id));
    throw new AppError(429, "OTP_LOCKED", "Too many wrong codes. Please ask for a new one.");
  }
  const left = MAX_ATTEMPTS - count;
  throw new AppError(400, "OTP_WRONG", `That code isn't right. You have ${left} ${left === 1 ? "try" : "tries"} left.`);
}

export function maskContact(i: Identifier): string {
  if (i.channel === "sms") return `+91 ${i.value.slice(3, 5)}••• ••${i.value.slice(-3)}`;
  const [user = "", domain = ""] = i.value.split("@");
  return `${user.slice(0, 2)}•••@${domain}`;
}
