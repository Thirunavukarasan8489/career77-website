import { Types } from "mongoose";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { onWriteReportFailed, writeReport } from "@/jobs/write-report.job";
import { PortalJob } from "@/jobs/portal-job.model";
import { op, withTransaction } from "@/config/database";
import { recordConsent } from "@/modules/candidate/candidate-consent";
import { Candidate } from "@/modules/candidate/candidate.model";
import { deleteAccount, exportData } from "@/modules/candidate/candidate.controller";
import { CreditBalance } from "@/modules/credit/credit-balance.model";
import { CreditBatch } from "@/modules/credit/credit-batch.model";
import { CreditCost } from "@/modules/credit/credit-cost.model";
import { getInterviewCost, listPublicCosts } from "@/modules/credit/credit-costs";
import { CreditLedgerEntry } from "@/modules/credit/credit-ledger-entry.model";
import { giveCredits, hasHeldCredits, reserveCredits, returnCredits, settleCredits } from "@/modules/credit/credit-ledger";
import { findNextEndingCredits, getCreditBalance, listCreditEntries } from "@/modules/credit/credit.controller";
import { forgetSignUpCredits, getInboxAddress, giveSignUpCredits } from "@/modules/credit/sign-up-credits";
import { SignUpCredit } from "@/modules/credit/sign-up-credit.model";
import { createInterview, endInterview, answerTurn } from "@/modules/interview/interview.controller";
import { Interview, type RoundKey } from "@/modules/interview/interview.model";
import { Report } from "@/modules/report/report.model";
import { createTailored } from "@/modules/resume/resume.controller";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { addTestData } from "@/scripts/test-data";
import { code, expectEqualCredits, findAvailable, giveTestCredits, makeCandidate, withDatabase } from "./helpers";

withDatabase();
beforeAll(async () => void (await addTestData()));
afterEach(async () => {
  vi.restoreAllMocks();
  await expectEqualCredits();
});

const jobId = () => String(new Types.ObjectId());
const reserve = (candidateId: string, credits: number, id = jobId()) => withTransaction((session) => reserveCredits({ candidateId, credits, jobId: id, description: "Test" }, session)).then(() => id);
const settle = (id: string, usedCredits: number) => withTransaction((session) => settleCredits({ jobId: id, usedCredits }, session));
const giveBack = (id: string) => withTransaction((session) => returnCredits(id, session));
const input = { role: "Frontend Developer", level: "mid", mode: "text", type: "full" } as const;

async function person(credits = 300) {
  const made = await makeCandidate();
  await recordConsent(made.id, "ai_processing", true, "sign_up");
  await giveTestCredits(made.id, credits);
  return made;
}

describe("credit ledger", () => {
  it("lets only one of ten requests at once use credits for one", async () => {
    const { id } = await person(50);
    const results = await Promise.all(Array.from({ length: 10 }, () => code(reserve(id, 40))));
    expect(results.filter((r) => r === "OK")).toHaveLength(1);
    expect(results.filter((r) => r === "INSUFFICIENT_CREDITS")).toHaveLength(9);
    expect(await getCreditBalance(id)).toEqual({ available: 10, held: 40 });
  });
  it("holds once for a job, however often it is asked", async () => {
    const { id } = await person(100);
    const job = jobId();
    await Promise.all(Array.from({ length: 5 }, () => reserve(id, 40, job)));
    expect(await getCreditBalance(id)).toEqual({ available: 60, held: 40 });
  });
  it("counts either the use or the return when both come at the same moment", async () => {
    for (let i = 0; i < 5; i++) {
      const { id } = await person(100);
      const job = await reserve(id, 40);
      const done = await Promise.all([settle(job, 30), giveBack(job), settle(job, 30), giveBack(job)]);
      expect(done.filter(Boolean)).toHaveLength(1);
      const isUsed = done[0] || done[2];
      expect(await getCreditBalance(id)).toEqual({ available: isUsed ? 70 : 100, held: 0 });
    }
  });
  it("charges nothing for work that ends after the credits were returned", async () => {
    const { id } = await person(100);
    const job = await reserve(id, 40);
    await giveBack(job);
    expect(await settle(job, 40)).toBe(false);
    expect(await getCreditBalance(id)).toEqual({ available: 100, held: 0 });
  });
  it("never takes more than was held", async () => {
    const { id } = await person(100);
    await settle(await reserve(id, 40), 90);
    expect(await findAvailable(id)).toBe(60);
  });
  it("uses the credits first that end first, and the ones without an end last", async () => {
    const { id } = await makeCandidate();
    const day = (n: number) => new Date(Date.now() + n * 86_400_000);
    await giveTestCredits(id, 50);
    await giveTestCredits(id, 50, day(20));
    await giveTestCredits(id, 50, day(5));
    expect(await findNextEndingCredits(id)).toMatchObject({ credits: 50, at: expect.any(String) });
    await settle(await reserve(id, 70), 70);
    const left = await CreditBatch.find({ candidateId: id }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(left.map((b) => b.remainingCredits)).toEqual([50, 30, 0]);
  });
  it("gives once for the same key, also at the same moment and to a new candidate", async () => {
    const { id } = await makeCandidate();
    const give = () => withTransaction((session) => giveCredits({ candidateId: id, credits: 20, source: "credit_pack", description: "Test", idempotencyKey: `same_${id}` }, session));
    expect((await Promise.all([give(), give(), give(), give()])).filter(Boolean)).toHaveLength(1);
    expect(await findAvailable(id)).toBe(20);
  });
  it.each([
    ["the batch", () => vi.spyOn(CreditBatch, "updateOne")],
    ["the entry", () => vi.spyOn(CreditLedgerEntry, "create")],
  ])("changes nothing when it stops before %s is saved", async (_name, spy) => {
    const { id } = await person(100);
    const job = await reserve(id, 40);
    spy().mockImplementationOnce((() => Promise.reject(new Error("stopped"))) as never);
    await expect(settle(job, 40)).rejects.toThrow("stopped");
    expect(await getCreditBalance(id)).toEqual({ available: 60, held: 40 });
    expect(await settle(job, 40)).toBe(true);
  });
  it("allows work that costs nothing, also without any credits", async () => {
    const { id } = await makeCandidate();
    const job = await reserve(id, 0);
    expect(await hasHeldCredits(job)).toBe(true);
    expect(await settle(job, 0)).toBe(true);
  });
  it("shows the candidate what was used, without the steps in between", async () => {
    const { id } = await person(100);
    await settle(await reserve(id, 40), 30);
    await giveBack(await reserve(id, 40));
    expect((await listCreditEntries(id)).map((e) => [e.type, e.credits])).toEqual([["reversed", 0], ["settled", -30], ["granted", 100]]);
  });
});

describe("credits of an interview", () => {
  const rounds: RoundKey[] = ["introduction", "resume", "technical"];
  const answered = (keys: RoundKey[]) => keys.map((round, i) => ({ id: `t${i}`, round, followUp: false, question: "Q", answer: "First I measured it.", askedAt: new Date(), answeredAt: new Date() }));

  it("holds all rounds and the report, and takes only the answered rounds and the report", async () => {
    const { id } = await person(300);
    const { id: interviewId } = await createInterview(id, input, "three");
    expect(await getCreditBalance(id)).toEqual({ available: 30, held: 270 });
    await Interview.updateOne({ _id: interviewId }, { $set: { turns: [...answered(rounds), { ...answered(["technical"])[0], followUp: true }] } });
    // A new price counts for new interviews only.
    await CreditCost.updateOne({ actionKey: "text_interview_round" }, { $set: { credits: 99 } });
    expect(await endInterview(id, interviewId)).toEqual({ status: "processing" });
    await vi.waitFor(async () => expect(await getCreditBalance(id)).toEqual({ available: 300 - (3 * 40 + 30), held: 0 }), { timeout: 10_000 });
    await CreditCost.updateOne({ actionKey: "text_interview_round" }, { $set: { credits: 40 } });
    expect(await Report.countDocuments({ interviewId })).toBe(1);
  });
  it("writes and charges one report when two workers do the same job", async () => {
    const { id } = await person(300);
    const { id: interviewId } = await createInterview(id, input, "two-workers");
    await Interview.updateOne({ _id: interviewId }, { $set: { turns: answered(rounds), status: "processing" } });
    await Promise.all([writeReport({ interviewId }), writeReport({ interviewId }), writeReport({ interviewId })]);
    expect(await Report.countDocuments({ interviewId })).toBe(1);
    expect(await findAvailable(id)).toBe(150);
  });
  it("leaves no report and no charge when the last step stops, and works the next time", async () => {
    const { id } = await person(300);
    const { id: interviewId } = await createInterview(id, input, "stops");
    await Interview.updateOne({ _id: interviewId }, { $set: { turns: answered(rounds), status: "processing" } });
    vi.spyOn(PortalJob, "create").mockRejectedValueOnce(new Error("stopped") as never);
    await expect(writeReport({ interviewId })).rejects.toThrow("stopped");
    expect(await Report.countDocuments({ interviewId })).toBe(0);
    expect(await getCreditBalance(id)).toEqual({ available: 30, held: 270 });
    await writeReport({ interviewId });
    expect(await findAvailable(id)).toBe(150);
  });
  it("gives everything back when the report fails for good", async () => {
    const { id } = await person(300);
    const { id: interviewId } = await createInterview(id, input, "fails");
    await Interview.updateOne({ _id: interviewId }, { $set: { turns: answered(rounds), status: "processing" } });
    await Promise.all([onWriteReportFailed({ interviewId }), onWriteReportFailed({ interviewId })]);
    expect(await getCreditBalance(id)).toEqual({ available: 300, held: 0 });
  });
  it("is closed, without a report, when its credits were returned in the meantime", async () => {
    const { id } = await person(300);
    const { id: interviewId } = await createInterview(id, input, "too-long");
    await Interview.updateOne({ _id: interviewId }, { $set: { turns: [...answered(["introduction"]), { id: "open", round: "resume", followUp: false, question: "Q", askedAt: new Date() }] } });
    await giveBack(interviewId); // as the admin worker does after some hours
    expect(await code(answerTurn(id, interviewId, { turnId: "open", answer: "More", spoken: false }))).toBe("INTERVIEW_ENDED");
    expect((await Interview.findById(interviewId).lean())?.status).toBe("cancelled");
    expect(await PortalJob.countDocuments({ "payload.interviewId": interviewId })).toBe(0);
    expect(await findAvailable(id)).toBe(300);
  });
  it("doesn't exist when the credits are too few, and the same request works after a top-up", async () => {
    const { id } = await person(100);
    expect(await code(createInterview(id, input, "poor"))).toBe("INSUFFICIENT_CREDITS");
    expect(await Interview.countDocuments({ candidateId: id })).toBe(0);
    await giveTestCredits(id, 200);
    await createInterview(id, input, "poor");
    expect(await getCreditBalance(id)).toEqual({ available: 30, held: 270 });
  });
  it("leaves no held credits when saving the interview fails", async () => {
    const { id } = await person(300);
    vi.spyOn(Interview, "create").mockRejectedValueOnce(new Error("stopped") as never);
    await expect(createInterview(id, input, "no-save")).rejects.toThrow("stopped");
    expect(await getCreditBalance(id)).toEqual({ available: 300, held: 0 });
    expect(await createInterview(id, input, "no-save")).toEqual({ id: expect.any(String) });
  });
});

describe("credits of a resume for a role", () => {
  it("are taken once for two clicks, and not at all without enough", async () => {
    const { id } = await person(30);
    const base = await ResumeVersion.create({ candidateId: id, resumeId: new Types.ObjectId(), number: 1, label: "Uploaded resume", status: "ready", content: { summary: "Frontend developer", skills: ["React"] } });
    const made = await Promise.all([1, 2, 3].map(() => createTailored(id, "Data Analyst", "same-click")));
    expect(new Set(made).size).toBe(1);
    await vi.waitFor(async () => expect(await getCreditBalance(id)).toEqual({ available: 10, held: 0 }), { timeout: 10_000 });
    expect(await code(createTailored(id, "Data Analyst", "next"))).toBe("INSUFFICIENT_CREDITS");
    expect(await ResumeVersion.countDocuments({ candidateId: id, _id: op({ $ne: base._id }) })).toBe(1);
  });
  it("gives two versions at once two numbers", async () => {
    const { id } = await person(100);
    await ResumeVersion.create({ candidateId: id, resumeId: new Types.ObjectId(), number: 1, label: "Uploaded resume", status: "ready", content: { skills: ["React"] } });
    await Promise.all(["a", "b", "c"].map((key) => createTailored(id, "Data Analyst", key)));
    await vi.waitFor(async () => expect(await ResumeVersion.countDocuments({ candidateId: id, status: "ready" })).toBe(4), { timeout: 10_000 });
    expect((await ResumeVersion.find({ candidateId: id }).sort({ number: 1 }).lean()).map((v) => v.number)).toEqual([1, 2, 3, 4]);
    expect(await findAvailable(id)).toBe(40);
  });
});

describe("credit costs", () => {
  it("close a tool while its cost is a draft or missing", async () => {
    const { id } = await person(300);
    await CreditCost.updateOne({ actionKey: "performance_report" }, { $set: { status: "draft" } });
    expect(await code(createInterview(id, input, "draft"))).toBe("COST_NOT_SET");
    expect((await listPublicCosts()).map((c) => c.tool)).toEqual(["Resume review", "Resume for a role"]);
    await CreditCost.updateOne({ actionKey: "performance_report" }, { $set: { status: "active" } });
    expect(await getInterviewCost("full", "text")).toEqual({ perRound: 40, report: 30, total: 270 });
    expect(await code(getInterviewCost("full", "voice"))).toBe("COST_NOT_SET");
    expect((await listPublicCosts()).at(-1)).toEqual({ tool: "Full text interview · 6 rounds and report", credits: "Up to 270" });
  });
});

describe("free credits for signing up", () => {
  const signUp = async (email: string) => {
    const { id } = await makeCandidate({ email });
    await withTransaction((session) => giveSignUpCredits({ _id: new Types.ObjectId(id), email }, session));
    return id;
  };
  it("see one inbox behind many addresses", () => {
    expect(["Priya.K+1@gmail.com", "priyak@googlemail.com", "p.r.i.y.a.k@gmail.com"].map(getInboxAddress)).toEqual(Array(3).fill("priyak@gmail.com"));
    expect(getInboxAddress("first.last+x@example.com")).toBe("first.last@example.com");
    expect(getInboxAddress("firstlast@example.com")).not.toBe(getInboxAddress("first.last@example.com"));
  });
  it("are given once for each inbox, also when the accounts are made at the same moment", async () => {
    const first = await signUp("asha.rao@gmail.com");
    expect(await findAvailable(first)).toBe(300);
    expect(await findAvailable(await signUp("asharao+1@gmail.com"))).toBe(0);
    const ids = await Promise.all([1, 2, 3].map((n) => signUp(`many+${n}@gmail.com`)));
    const given = await Promise.all(ids.map(findAvailable));
    expect(given.sort((a, b) => a - b)).toEqual([0, 0, 300]);
  });
  it("aren't given again after the account was deleted, and no email is kept", async () => {
    const id = await signUp("back@gmail.com");
    await deleteAccount(id);
    const row = (await SignUpCredit.find({ deleteAt: op({ $exists: true }) }).lean())[0]!;
    expect(row.candidateId).toBeUndefined();
    expect(JSON.stringify(row)).not.toMatch(/back|gmail/);
    const months = (row.deleteAt!.getTime() - Date.now()) / (30.44 * 86_400_000);
    expect(months).toBeGreaterThan(11.8);
    expect(months).toBeLessThan(12.2);
    expect(await findAvailable(await signUp("back@gmail.com"))).toBe(0);
    expect((await SignUpCredit.collection.indexes()).find((i) => i.key.deleteAt)?.expireAfterSeconds).toBe(0);
  });
  it("don't touch the row of someone else", async () => {
    await signUp("stays@gmail.com");
    const before = await SignUpCredit.countDocuments({ deleteAt: op({ $exists: true }) });
    await withTransaction((session) => forgetSignUpCredits(jobId(), session));
    expect(await SignUpCredit.countDocuments({ deleteAt: op({ $exists: true }) })).toBe(before);
  });
});

describe("credits of a deleted account", () => {
  it("are in the download, and nothing stays on hold", async () => {
    const { id } = await person(300);
    await createInterview(id, input, "deleted");
    const data = await exportData(id);
    expect(data.credits).toMatchObject({ available: 30, held: 270, entries: [{ type: "granted", balanceChange: 300 }, { type: "reserved", heldChange: 270 }], batches: [{ grantedCredits: 300 }] });
    await deleteAccount(id);
    expect(await getCreditBalance(id)).toEqual({ available: 300, held: 0 });
    expect(await CreditLedgerEntry.countDocuments({ candidateId: id })).toBe(3);
    expect(await CreditBalance.countDocuments({ candidateId: id })).toBe(1);
    expect((await Candidate.findById(id).lean())?.status).toBe("deleted");
  });
});
