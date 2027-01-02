import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as readInterview } from "@/app/api/v1/interviews/[id]/route";
import { POST as sendAnswer } from "@/app/api/v1/interviews/[id]/turn/route";
import { POST as startInterview } from "@/app/api/v1/interviews/route";
import { POST as logoutEverywhere } from "@/app/api/v1/auth/logout-everywhere/route";
import { POST as refresh } from "@/app/api/v1/auth/refresh/route";
import { POST as saveConsent } from "@/app/api/v1/me/consents/route";
import { POST as deleteMe } from "@/app/api/v1/me/delete/route";
import { GET as exportMe } from "@/app/api/v1/me/export/route";
import { POST as onboard } from "@/app/api/v1/me/onboarding/route";
import { GET as readMe, PATCH as changeMe } from "@/app/api/v1/me/route";
import { POST as startUpload } from "@/app/api/v1/resumes/upload-url/route";
import { ACCESS_COOKIE, CSRF_COOKIE, REFRESH_COOKIE } from "@/lib/cookies";
import { newCsrfToken } from "@/middleware/csrf";
import { CandidateActivityLog } from "@/modules/activity-log/activity-log.model";
import { verifyOtp } from "@/modules/auth/auth.controller";
import { createChallenge, createCode, type Challenge } from "@/modules/auth/otp";
import { createSession } from "@/modules/auth/session";
import { CandidateConsent } from "@/modules/candidate/candidate-consent.model";
import { Candidate, type CandidateStatus } from "@/modules/candidate/candidate.model";
import { getConsents, recordConsent } from "@/modules/candidate/candidate-consent";
import { getBalance, grant } from "@/modules/credit/credit.controller";
import { CreditLedger } from "@/modules/credit/credit-ledger.model";
import { createInterview, findRunningInterview, getInterview } from "@/modules/interview/interview.controller";
import { Plan } from "@/modules/subscription/plan.model";
import { Subscription } from "@/modules/subscription/subscription.model";
import { makeCandidate, withDatabase } from "./helpers";

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));
withDatabase();
beforeAll(async () => void (await Plan.create({ code: "free", kind: "plan", name: "Free", pricePaise: 0, monthlyCredits: 100, active: true })));
afterEach(() => void vi.restoreAllMocks());

const signUp = (email: string, over: Partial<Challenge> = {}): Challenge => ({ channel: "email", value: email, mode: "signup", name: "Asha Rao", aiConsent: false, voiceConsent: false, ...over });
async function verify(c: Challenge) {
  const id = await createChallenge(c);
  return verifyOtp(id, await createCode(id), "test");
}

type Handler = (req: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
async function call(handler: Handler, token: string, over: { method?: string; body?: unknown; params?: Record<string, string>; refresh?: string } = {}) {
  const csrf = newCsrfToken();
  const method = over.method ?? "POST";
  const req = new NextRequest("http://localhost:3000/api/v1/x", {
    method,
    body: method === "GET" ? undefined : JSON.stringify(over.body ?? {}),
    headers: { origin: "http://localhost:3000", "x-csrf-token": csrf, "idempotency-key": "test-key-1", cookie: `${CSRF_COOKIE}=${csrf}; ${ACCESS_COOKIE}=${token}; ${REFRESH_COOKIE}=${over.refresh ?? ""}` },
  });
  const res = await handler(req, { params: Promise.resolve(over.params ?? {}) });
  const text = await res.text();
  const json = res.headers.get("content-type")?.startsWith("application/json") ? JSON.parse(text) : null;
  return { status: res.status, code: json?.error?.code as string | undefined, fields: json?.error?.fields, data: json?.data, text };
}
async function signedIn(over: Parameters<typeof makeCandidate>[0] = {}) {
  const made = await makeCandidate(over);
  const tokens = await createSession(made.candidate, "test");
  return { ...made, token: tokens.access, refresh: tokens.refresh };
}
const PROFILE = { name: "Asha Rao", accountType: "student", targetRoleName: "Data Analyst", level: "fresher" };

describe("sign-up", () => {
  it("saves the fields that the admin panel needs, the consents and the free credits", async () => {
    await verify(signUp("asha@example.com", { aiConsent: true }));
    const c = (await Candidate.findOne({ email: "asha@example.com" }).lean())!;
    expect(c).toMatchObject({
      name: "Asha Rao", isEmailVerified: true, isPhoneVerified: false, accountType: "professional", status: "active", hasPaymentIssue: false,
      currentPlanKey: "free", completedInterviewCount: 0, lastActiveAt: expect.any(Date), searchWords: ["asha", "rao", "asha rao", "asha@example.com"],
    });
    const consents = await CandidateConsent.find({ candidateId: c._id }).sort({ type: 1 }).lean();
    expect(consents.map((x) => [x.type, x.isGranted, x.source, x.policyVersion])).toEqual([
      ["ai_processing", true, "sign_up", expect.stringMatching(/^\d{4}-\d\d-\d\d$/)],
      ["voice_recording", false, "sign_up", expect.any(String)],
    ]);
    expect(await Subscription.countDocuments({ candidateId: c._id })).toBe(1);
    expect(await getBalance(String(c._id))).toBe(100);
  });
  it("makes one account with one set of free credits when two arrive at once", async () => {
    const all = await Promise.all([1, 2, 3].map(() => verify(signUp("twice@example.com"))));
    expect(all.every((r) => r.tokens.access)).toBe(true);
    const found = await Candidate.find({ email: "twice@example.com" }).lean();
    expect(found).toHaveLength(1);
    const mine = { candidateId: found[0]!._id };
    expect(await Subscription.countDocuments(mine)).toBe(1);
    expect(await CreditLedger.countDocuments(mine)).toBe(1);
    expect(await getBalance(String(found[0]!._id))).toBe(100);
    expect(await CandidateConsent.countDocuments(mine)).toBe(2);
  });
  it("leaves nothing behind when it stops in the middle, and works the next time", async () => {
    const stop = vi.spyOn(Subscription, "create").mockRejectedValue(new Error("stopped") as never);
    await expect(verify(signUp("middle@example.com"))).rejects.toThrow("stopped");
    expect(await Candidate.countDocuments({ email: "middle@example.com" })).toBe(0);
    stop.mockRestore();
    await verify(signUp("middle@example.com"));
    const c = await Candidate.findOne({ email: "middle@example.com" }).lean();
    expect(await CandidateConsent.countDocuments({ candidateId: c!._id })).toBe(2);
    expect(await getBalance(String(c!._id))).toBe(100);
  });
  it("can't change the name or the consents of an account that exists", async () => {
    const { id } = await makeCandidate({ email: "there@example.com" });
    await verify(signUp("there@example.com", { name: "Someone Else", aiConsent: true }));
    expect((await Candidate.findById(id).lean())?.name).toBe("Test Person");
    expect(await getConsents(id)).toEqual({ ai: false, voice: false });
  });
});

describe("an account that an admin added", () => {
  /** As the admin panel writes it: without the fields that only this app uses. */
  async function addByAdmin(email: string) {
    const { insertedId } = await Candidate.collection.insertOne({
      name: "Ravi Iyer", email, isEmailVerified: false, isPhoneVerified: false, searchWords: [], accountType: "student", status: "active", hasPaymentIssue: false,
      currentPlanKey: "free", completedInterviewCount: 0, addedByAdminId: new Candidate()._id, createdAt: new Date(), updatedAt: new Date(),
    } as never);
    return String(insertedId);
  }
  it("is confirmed by the first sign-in, asks for consent and gets no second credits", async () => {
    const id = await addByAdmin("ravi@example.com");
    const { next, tokens } = await verify({ ...signUp("ravi@example.com"), mode: "login", name: undefined });
    expect(next).toBe("/candidate/onboarding");
    expect((await Candidate.findById(id).lean())?.isEmailVerified).toBe(true);
    expect(await CreditLedger.countDocuments({ candidateId: id })).toBe(0);
    expect(await CandidateConsent.countDocuments({ candidateId: id })).toBe(0);
    expect((await call(readMe, tokens.access, { method: "GET" })).data).toMatchObject({ name: "Ravi Iyer", accountType: "student" });
    // Without a token version in the document, "sign out everywhere" still ends the access token.
    expect((await call(logoutEverywhere, tokens.access)).status).toBe(200);
    expect((await call(readMe, tokens.access, { method: "GET" })).status).toBe(401);
  });
  it("keeps the consents that were chosen on the sign-up form", async () => {
    const id = await addByAdmin("ravi2@example.com");
    await verify(signUp("ravi2@example.com", { aiConsent: true }));
    expect(await getConsents(id)).toEqual({ ai: true, voice: false });
    expect(await CreditLedger.countDocuments({ candidateId: id })).toBe(0);
  });
});

describe("status of the account", () => {
  const setStatus = (id: string, status: CandidateStatus) => Candidate.updateOne({ _id: id }, { $set: { status } });
  const input = { role: "Frontend Developer", level: "mid", mode: "text", type: "full" } as const;

  it.each(["suspended", "deletion_requested"] as const)("%s while signed in: everything new is refused, and nothing changes", async (status) => {
    const { id, token } = await signedIn();
    await recordConsent(id, "ai_processing", true, "sign_up");
    await grant({ candidateId: id, type: "purchase", amount: 100, reason: "test", sourceKey: `h:${id}` });
    await setStatus(id, status);
    const tries = await Promise.all([
      call(readMe, token, { method: "GET" }), call(changeMe, token, { method: "PATCH", body: PROFILE }), call(onboard, token, { body: { ...PROFILE, ai: true, voice: true } }),
      call(saveConsent, token, { body: { type: "voice_recording", isGranted: true } }), call(deleteMe, token, { body: { confirm: "DELETE" } }), call(exportMe, token, { method: "GET" }),
      call(startInterview, token, { body: input }), call(startUpload, token, { body: { fileName: "cv.pdf", contentType: "application/pdf", size: 10 } }),
    ]);
    expect(tries.map((t) => [t.status, t.code])).toEqual(tries.map(() => [403, "ACCOUNT_ON_HOLD"]));
    expect((await Candidate.findById(id).lean())?.name).toBe("Test Person");
    expect(await getBalance(id)).toBe(100);
    await setStatus(id, "active");
    expect((await call(readMe, token, { method: "GET" })).status).toBe(200);
  });
  it("suspended during an interview: it can be finished, and no other can be started", async () => {
    const { id, token } = await signedIn();
    await recordConsent(id, "ai_processing", true, "sign_up");
    await grant({ candidateId: id, type: "purchase", amount: 100, reason: "test", sourceKey: `i:${id}` });
    const { id: interviewId } = await createInterview(id, input, "hold-1");
    await setStatus(id, "suspended");
    expect(await findRunningInterview(id)).toBe(interviewId);
    for (let i = 0; i < 12; i++) {
      const view = await getInterview(id, interviewId);
      if (view.status !== "live") break;
      const res = await call(sendAnswer, token, { params: { id: interviewId }, body: { turnId: view.turnId, answer: "First I measured the page, then I split the bundle, and as a result it became fast.", spoken: false } });
      expect(res.status).toBe(200);
    }
    await vi.waitFor(async () => expect((await call(readInterview, token, { method: "GET", params: { id: interviewId } })).data.status).toBe("complete"), { timeout: 10_000 });
    expect(await findRunningInterview(id)).toBeNull();
    expect((await call(startInterview, token, { body: input })).code).toBe("ACCOUNT_ON_HOLD");
  });
  it("suspended: still can't open someone else's interview", async () => {
    const a = await signedIn();
    await recordConsent(a.id, "ai_processing", true, "sign_up");
    await grant({ candidateId: a.id, type: "purchase", amount: 100, reason: "test", sourceKey: `o:${a.id}` });
    const { id: interviewId } = await createInterview(a.id, input, "hold-2");
    const b = await signedIn({ status: "suspended" });
    expect((await call(readInterview, b.token, { method: "GET", params: { id: interviewId } })).status).toBe(404);
    expect(await findRunningInterview(b.id)).toBeNull();
  });
  it("deleted: every token stops, and the email can sign up again", async () => {
    const { id, token, refresh: refreshToken } = await signedIn({ email: "gone@example.com", phone: "+919876543210" });
    expect((await call(deleteMe, token, { body: { confirm: "delete" } })).status).toBe(400);
    expect((await call(deleteMe, token, { body: { confirm: "DELETE" } })).status).toBe(200);
    expect((await call(readMe, token, { method: "GET" })).status).toBe(401);
    expect((await call(refresh, "", { refresh: refreshToken })).status).toBe(401);
    await verify(signUp("gone@example.com"));
    expect(String((await Candidate.findOne({ email: "gone@example.com" }).lean())?._id)).not.toBe(id);
    expect(JSON.stringify(await CandidateActivityLog.find({ candidateId: id }).lean())).not.toMatch(/gone@example|9876543210/);
  });
});

describe("profile and consent", () => {
  it("saves the profile and the words that admins search for", async () => {
    const { id, token } = await signedIn({ onboardedAt: undefined, email: "words@example.com" });
    expect((await call(onboard, token, { body: { ...PROFILE, ai: true, voice: false } })).status).toBe(200);
    expect(await Candidate.findById(id).lean()).toMatchObject({ ...PROFILE, onboardedAt: expect.any(Date), searchWords: ["asha", "rao", "asha rao", "words@example.com"] });
    expect(await getConsents(id)).toEqual({ ai: true, voice: false });
    await call(changeMe, token, { method: "PATCH", body: { ...PROFILE, name: "Asha Menon" } });
    expect((await Candidate.findById(id).lean())?.searchWords).toEqual(["asha", "menon", "asha menon", "words@example.com"]);
  });
  it("refuses fields that aren't on the form, operators and long texts", async () => {
    const { id, token } = await signedIn();
    for (const extra of [{ status: "active" }, { currentPlanKey: "pro" }, { candidateId: "b".repeat(24) }, { email: "new@example.com" }, { name: { $ne: "" } }, { targetRoleName: "x".repeat(61) }, { accountType: "admin" }]) {
      expect((await call(changeMe, token, { method: "PATCH", body: { ...PROFILE, ...extra } })).status).toBe(400);
    }
    expect((await call(saveConsent, token, { body: { type: "marketing", isGranted: true } })).status).toBe(400);
    expect((await Candidate.findById(id).lean())?.name).toBe("Test Person");
  });
  it("needs a session", async () => {
    for (const h of [onboard, saveConsent, deleteMe, logoutEverywhere]) expect((await call(h, "")).status).toBe(401);
    expect((await call(changeMe, "", { method: "PATCH", body: PROFILE })).status).toBe(401);
  });
  it("adds a consent row only when the answer changes", async () => {
    const { id, token } = await signedIn();
    for (const isGranted of [true, true, false]) expect((await call(saveConsent, token, { body: { type: "ai_processing", isGranted } })).status).toBe(200);
    const rows = await CandidateConsent.find({ candidateId: id }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(rows.map((r) => [r.isGranted, r.source])).toEqual([[true, "settings"], [false, "settings"]]);
    expect(await getConsents(id)).toEqual({ ai: false, voice: false });
  });
  it("saves the last visit at most once an hour", async () => {
    const old = new Date(Date.now() - 2 * 3600_000);
    const { id, token } = await signedIn({ lastActiveAt: old });
    await call(readMe, token, { method: "GET" });
    const first = (await Candidate.findById(id).lean())!.lastActiveAt!;
    expect(first.getTime()).toBeGreaterThan(old.getTime());
    await new Promise((r) => setTimeout(r, 5));
    await call(readMe, token, { method: "GET" });
    expect((await Candidate.findById(id).lean())!.lastActiveAt).toEqual(first);
  });
});
