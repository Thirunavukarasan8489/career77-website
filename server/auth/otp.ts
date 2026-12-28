import "server-only";
import { randomInt } from "node:crypto";
import { kv } from "@/db/redis";
import { env } from "@/lib/env";
import { AppError } from "@/server/shared/errors";
import { hmac, randomToken, safeEqual, sha256 } from "@/server/shared/ids";
import type { Identifier } from "./schemas";

export const CODE_TTL_SEC = 5 * 60;
export const RESEND_COOLDOWN_SEC = 60;
const CHALLENGE_TTL_SEC = 30 * 60;
const MAX_ATTEMPTS = 5;
const LOCK_SEC = 15 * 60;

/** What the candidate typed on the sign-up form. It is kept until the code is verified. */
export type Challenge = Identifier & { mode: "signup" | "login"; name?: string; aiConsent: boolean; voiceConsent: boolean; next?: string };

const who = (value: string) => sha256(value).slice(0, 32);
const codeKey = (id: string) => `otp:code:${id}`;
const triesKey = (id: string) => `otp:tries:${id}`;
const challengeKey = (id: string) => `otp:challenge:${id}`;
const lockKey = (value: string) => `otp:lock:${who(value)}`;
const coolKey = (value: string) => `otp:cool:${who(value)}`;

const lockedError = (ttl: number) => new AppError(429, "OTP_LOCKED", `Too many wrong codes. Please wait ${Math.max(1, Math.ceil(ttl / 60))} minutes and ask for a new one.`, ttl);

export async function createChallenge(c: Challenge): Promise<string> {
  const id = randomToken(24);
  await kv().set(challengeKey(id), JSON.stringify(c), CHALLENGE_TTL_SEC);
  return id;
}

export async function getChallenge(id: string | undefined): Promise<Challenge | null> {
  if (!id || !/^[\w-]{32}$/.test(id)) return null;
  const raw = await kv().get(challengeKey(id));
  return raw ? (JSON.parse(raw) as Challenge) : null;
}

/** Makes a new code for a challenge. The code is returned once for sending and stored only as an HMAC. */
export async function issueCode(id: string, c: Challenge): Promise<string> {
  const locked = await kv().ttl(lockKey(c.value));
  if (locked > 0) throw lockedError(locked);
  if (!(await kv().setNx(coolKey(c.value), "1", RESEND_COOLDOWN_SEC))) {
    const left = Math.max(1, await kv().ttl(coolKey(c.value)));
    throw new AppError(429, "OTP_COOLDOWN", `Please wait ${left} seconds before asking for another code.`, left);
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await kv().set(codeKey(id), hmac(env.OTP_PEPPER, `${id}:${code}`), CODE_TTL_SEC);
  await kv().del(triesKey(id));
  return code;
}

/** If sending failed, let the candidate ask again straight away. */
export const clearCooldown = (c: Challenge) => kv().del(coolKey(c.value));

export async function checkCode(id: string, c: Challenge, code: string): Promise<void> {
  const locked = await kv().ttl(lockKey(c.value));
  if (locked > 0) throw lockedError(locked);

  // Count the try before comparing, so parallel guesses cannot get past the limit.
  const { count } = await kv().hit(triesKey(id), CODE_TTL_SEC);
  const stored = await kv().get(codeKey(id));
  if (!stored) throw new AppError(400, "OTP_EXPIRED", "That code has expired. Ask for a new one.");

  const ok = count <= MAX_ATTEMPTS && safeEqual(stored, hmac(env.OTP_PEPPER, `${id}:${code}`));
  // take() makes the code single-use even when two correct requests arrive together.
  if (ok && (await kv().take(codeKey(id)))) {
    await kv().del(triesKey(id), challengeKey(id), coolKey(c.value));
    return;
  }
  if (count >= MAX_ATTEMPTS) {
    await kv().del(codeKey(id));
    await kv().set(lockKey(c.value), "1", LOCK_SEC);
    throw lockedError(LOCK_SEC);
  }
  const left = MAX_ATTEMPTS - count;
  throw new AppError(400, "OTP_WRONG", `That code isn't right. You have ${left} ${left === 1 ? "try" : "tries"} left.`);
}

export function maskIdentifier(i: Identifier): string {
  if (i.channel === "sms") return `+91 ${i.value.slice(3, 5)}••• ••${i.value.slice(-3)}`;
  const [user = "", domain = ""] = i.value.split("@");
  return `${user.slice(0, 2)}•••@${domain}`;
}
