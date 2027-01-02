import { describe, expect, it } from "vitest";
import { MemoryKv } from "@/config/redis";
import { Session } from "@/modules/auth/session.model";
import { verifyOtp } from "@/modules/auth/auth.controller";
import { checkCode, clearWait, createChallenge, isKnownDevice, issueCode, limitCodes, makeDeviceMark, type Challenge } from "@/modules/auth/otp";
import { limitAddress } from "@/middleware/rate-limit";
import { createSession, revokeAllSessions, rotateSession } from "@/modules/auth/session";
import { readRefreshToken, signAccessToken, verifyAccessToken } from "@/modules/auth/tokens";
import { code, makeCandidate, withDatabase } from "./helpers";

withDatabase();
const challenge = (value: string): Challenge => ({ channel: "email", value, mode: "login", aiConsent: false, voiceConsent: false });

describe("one-time codes", () => {
  it("works once", async () => {
    const id = await createChallenge(challenge("a@example.com"));
    const value = await issueCode(id);
    expect(value).toMatch(/^\d{6}$/);
    expect(await code(checkCode(id, value))).toBe("OK");
    expect(await code(checkCode(id, value))).toBe("OTP_EXPIRED");
  });
  it("ends after five wrong tries, for the right code too, but only for that sign-in", async () => {
    const c = challenge("b@example.com");
    const [stranger, owner] = [await createChallenge(c), await createChallenge(c)];
    const [right, ownersCode] = [await issueCode(stranger), await issueCode(owner)];
    const wrong = right === "000000" ? "111111" : "000000";
    const got = [];
    for (let i = 0; i < 5; i++) got.push(await code(checkCode(stranger, wrong)));
    expect(got).toEqual(["OTP_WRONG", "OTP_WRONG", "OTP_WRONG", "OTP_WRONG", "OTP_LOCKED"]);
    expect(await code(checkCode(stranger, right))).toBe("OTP_EXPIRED");
    expect(await code(checkCode(owner, ownersCode))).toBe("OK");
  });
  it("cannot be beaten by guessing in parallel", async () => {
    const id = await createChallenge(challenge("c@example.com"));
    const right = await issueCode(id);
    const guesses = Array.from({ length: 40 }, (_, i) => String(i).padStart(6, "0")).filter((g) => g !== right);
    await Promise.all(guesses.map((g) => code(checkCode(id, g))));
    expect(await code(checkCode(id, right))).toBe("OTP_EXPIRED");
  });
  it("belongs to one sign-in and doesn't open another", async () => {
    const c = challenge("c2@example.com");
    const [a, b] = [await createChallenge(c), await createChallenge(c)];
    const value = await issueCode(a);
    while ((await issueCode(b)) === value);
    expect(await code(checkCode(b, value))).toBe("OTP_WRONG");
  });
  it("waits a minute between codes, but a stranger elsewhere can't make the owner wait", async () => {
    const c = challenge("d@example.com");
    expect(await code(limitCodes(c, "10.1.0.1"))).toBe("OK");
    expect(await code(limitCodes(c, "10.1.0.1"))).toBe("OTP_COOLDOWN");
    expect(await code(limitCodes(c, "10.1.0.2"))).toBe("OK");
  });
  it("is sent 10 times a day from one place and 30 times in total, and a known browser still gets one", async () => {
    const c = challenge("e@example.com");
    const ask = async (address: string, from = c) => {
      await clearWait(from, address);
      return code(limitCodes(from, address));
    };
    for (let place = 0; place < 3; place++) {
      for (let i = 0; i < 10; i++) expect(await ask(`10.2.0.${place}`)).toBe("OK");
      if (place === 0) expect(await ask("10.2.0.0")).toBe("RATE_LIMITED");
    }
    expect(await ask("10.2.0.9")).toBe("RATE_LIMITED");
    expect(await ask("10.2.0.9", { ...c, isKnownDevice: true })).toBe("OK");
    expect(await ask("10.2.0.9", challenge("e2@example.com"))).toBe("OK");
  });
  it("knows a browser only by a mark that our server made for this email", () => {
    expect(isKnownDevice("f@example.com", makeDeviceMark("f@example.com"))).toBe(true);
    expect(isKnownDevice("f@example.com", makeDeviceMark("g@example.com"))).toBe(false);
    expect(isKnownDevice("f@example.com", "made-up")).toBe(false);
    expect(isKnownDevice("f@example.com", undefined)).toBe(false);
  });
  it("counts a whole IPv6 block as one address", () => {
    const block = limitAddress("2401:4900:1c2a:1::1");
    expect(limitAddress("2401:4900:1c2a:0001:ffff:1:2:3")).toBe(block);
    expect(limitAddress("2401:4900:1c2a:2::1")).not.toBe(block);
    expect(limitAddress("::1")).toBe("0:0:0:0::/64");
    expect(limitAddress("10.0.0.1")).toBe("10.0.0.1");
    expect(limitAddress("::ffff:10.0.0.1")).toBe("::ffff:10.0.0.1");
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
    return (await verifyOtp(id, await issueCode(id), "test")).next;
  };
  it("is the portal page the visitor wanted", async () => {
    await makeCandidate({ email: "next1@example.com" });
    expect(await signIn("next1@example.com", "/candidate/reports?page=2")).toBe("/candidate/reports?page=2");
  });
  it("is the start page when the address is not a portal page", async () => {
    await makeCandidate({ email: "next2@example.com" });
    expect(await signIn("next2@example.com", "/reports")).toBe("/candidate/dashboard");
  });
  it("is onboarding for someone new", async () => {
    await makeCandidate({ email: "next3@example.com", onboardedAt: undefined });
    expect(await signIn("next3@example.com", "/candidate/reports")).toBe("/candidate/onboarding");
  });
});

describe("sessions", () => {
  it("ends the whole family when an old refresh token is used again", async () => {
    const { candidate } = await makeCandidate();
    const first = await createSession(candidate, "test");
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
  it("ends 30 days after sign-in, however often it is used", async () => {
    const { candidate } = await makeCandidate();
    const first = await createSession(candidate, "test");
    const _id = readRefreshToken(first.refresh)?.sessionId;
    const soon = new Date(Date.now() + 60_000);
    await Session.updateOne({ _id }, { $set: { expiresAt: soon } });
    const second = await rotateSession(first.refresh);
    expect(second?.endsAt).toEqual(soon);
    expect((await Session.findById(_id).lean())?.expiresAt).toEqual(soon);
    await Session.updateOne({ _id }, { $set: { expiresAt: new Date(Date.now() - 1) } });
    expect(await rotateSession(second?.refresh)).toBeNull();
  });
  it("signs out everywhere", async () => {
    const { id, candidate } = await makeCandidate();
    const a = await createSession(candidate, "phone");
    await revokeAllSessions(id);
    expect(await rotateSession(a.refresh)).toBeNull();
  });
  it("rejects altered and foreign access tokens", async () => {
    const t = await signAccessToken({ candidateId: "a".repeat(24), sessionId: "b".repeat(24), ver: 0 });
    expect(await verifyAccessToken(t)).toMatchObject({ ver: 0 });
    expect(await verifyAccessToken(`${t.slice(0, -4)}AAAA`)).toBeNull();
    const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${t.split(".")[1]}.`;
    expect(await verifyAccessToken(none)).toBeNull();
  });
});
