import { describe, expect, it } from "vitest";
import { MemoryKv } from "@/config/redis";
import { Session } from "@/modules/auth/session.model";
import { User } from "@/modules/candidate/user.model";
import { verifyOtp } from "@/modules/auth/auth.controller";
import { checkCode, createChallenge, issueCode, type Challenge } from "@/modules/auth/otp";
import { createSession, revokeAllSessions, rotateSession } from "@/modules/auth/session";
import { readRefreshToken, signAccessToken, verifyAccessToken } from "@/modules/auth/tokens";
import { code, makeUser, withDatabase } from "./helpers";

withDatabase();
const challenge = (value: string): Challenge => ({ channel: "email", value, mode: "login", aiConsent: false, voiceConsent: false });

describe("one-time codes", () => {
  it("works once", async () => {
    const c = challenge("a@example.com");
    const id = await createChallenge(c);
    const value = await issueCode(id, c);
    expect(value).toMatch(/^\d{6}$/);
    expect(await code(checkCode(id, c, value))).toBe("OK");
    expect(await code(checkCode(id, c, value))).toBe("OTP_EXPIRED");
  });
  it("locks after five wrong tries, for the right code too", async () => {
    const c = challenge("b@example.com");
    const id = await createChallenge(c);
    const right = await issueCode(id, c);
    const wrong = right === "000000" ? "111111" : "000000";
    const got = [];
    for (let i = 0; i < 5; i++) got.push(await code(checkCode(id, c, wrong)));
    expect(got).toEqual(["OTP_WRONG", "OTP_WRONG", "OTP_WRONG", "OTP_WRONG", "OTP_LOCKED"]);
    expect(await code(checkCode(id, c, right))).toBe("OTP_LOCKED");
    const again = await createChallenge(c);
    expect(await code(issueCode(again, c))).toBe("OTP_LOCKED");
  });
  it("cannot be beaten by guessing in parallel", async () => {
    const c = challenge("c@example.com");
    const id = await createChallenge(c);
    const right = await issueCode(id, c);
    const guesses = Array.from({ length: 40 }, (_, i) => String(i).padStart(6, "0")).filter((g) => g !== right);
    await Promise.all(guesses.map((g) => code(checkCode(id, c, g))));
    expect(await code(checkCode(id, c, right))).toBe("OTP_LOCKED");
  });
  it("waits a minute between codes", async () => {
    const c = challenge("d@example.com");
    await issueCode(await createChallenge(c), c);
    expect(await code(issueCode(await createChallenge(c), c))).toBe("OTP_COOLDOWN");
  });
  it("starts a counter's expiry on the first hit only", async () => {
    const kv = new MemoryKv();
    await kv.hit("k", 100);
    expect((await kv.hit("k", 9999)).ttl).toBeLessThanOrEqual(100);
  });
});

describe("the page after sign-in", () => {
  const signIn = async (email: string, next?: string) => {
    const c = { ...challenge(email), next };
    const id = await createChallenge(c);
    return (await verifyOtp(id, await issueCode(id, c), "test")).next;
  };
  it("is the portal page the visitor wanted", async () => {
    await User.create({ name: "Asha", email: "next1@example.com", onboardedAt: new Date() });
    expect(await signIn("next1@example.com", "/candidate/reports?page=2")).toBe("/candidate/reports?page=2");
  });
  it("is the start page when the address is not a portal page", async () => {
    await User.create({ name: "Asha", email: "next2@example.com", onboardedAt: new Date() });
    expect(await signIn("next2@example.com", "/reports")).toBe("/candidate/dashboard");
  });
  it("is onboarding for someone new", async () => {
    await User.create({ name: "Asha", email: "next3@example.com" });
    expect(await signIn("next3@example.com", "/candidate/reports")).toBe("/candidate/onboarding");
  });
});

describe("sessions", () => {
  it("ends the whole family when an old refresh token is used again", async () => {
    const { user } = await makeUser();
    const first = await createSession(user, "test");
    const second = await rotateSession(first.refresh);
    expect(second?.refresh).toBeTruthy();
    // Another tab refreshing at the same moment gets a new access token but no new refresh token.
    const tab = await rotateSession(first.refresh);
    expect(tab).toMatchObject({ access: expect.any(String) });
    expect(tab?.refresh).toBeUndefined();

    await Session.updateOne({ _id: readRefreshToken(first.refresh)?.sessionId }, { $set: { rotatedAt: new Date(Date.now() - 60_000) } });
    expect(await rotateSession(first.refresh)).toBeNull();
    expect(await rotateSession(second?.refresh)).toBeNull();
  });
  it("signs out everywhere", async () => {
    const { id, user } = await makeUser();
    const a = await createSession(user, "phone");
    await revokeAllSessions(id);
    expect(await rotateSession(a.refresh)).toBeNull();
  });
  it("rejects altered and foreign access tokens", async () => {
    const t = await signAccessToken({ userId: "a".repeat(24), sessionId: "b".repeat(24), ver: 0 });
    expect(await verifyAccessToken(t)).toMatchObject({ ver: 0 });
    expect(await verifyAccessToken(`${t.slice(0, -4)}AAAA`)).toBeNull();
    const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${t.split(".")[1]}.`;
    expect(await verifyAccessToken(none)).toBeNull();
  });
});
