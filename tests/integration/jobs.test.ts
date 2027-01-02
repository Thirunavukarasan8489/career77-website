import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as handlers from "@/jobs/job-handlers";
import { addJob, MAX_ATTEMPTS, runJob, takeJob } from "@/jobs/job-queue";
import { PortalJob } from "@/jobs/portal-job.model";
import { withTransaction } from "@/config/database";
import { reserveCredits } from "@/modules/credit/credit-ledger";
import { Resume } from "@/modules/resume/resume.model";
import { saveContactMessage } from "@/modules/support/support.controller";
import { addToCount, deleteValues, getSecondsLeft, getValue, saveValue, saveValueOnce, takeValue, TemporaryValue } from "@/utils/temporary-values";
import { findAvailable, giveTestCredits, makeCandidate, withDatabase } from "./helpers";

vi.hoisted(() => void (process.env.SUPPORT_INBOX = "team@example.com"));
withDatabase();
afterEach(async () => {
  vi.restoreAllMocks();
  await PortalJob.deleteMany({});
});

const ten = <T>(run: () => Promise<T>) => Promise.all(Array.from({ length: 10 }, run));
const past = (ms = 1000) => new Date(Date.now() - ms);

describe("temporary values", () => {
  it("are read until they end", async () => {
    await saveValue("a", "one", 60);
    await saveValue("a", "two", 60);
    expect(await getValue("a")).toBe("two");
    expect(await getSecondsLeft("a")).toBeGreaterThan(55);
    await TemporaryValue.updateOne({ _id: "a" }, { $set: { expiresAt: past() } }); // MongoDB has not cleared it yet
    expect(await getValue("a")).toBeNull();
    expect(await takeValue("a")).toBeNull();
    expect(await getSecondsLeft("a")).toBe(0);
    await saveValue("b", "x", 60);
    await deleteValues("a", "b", "c");
    expect(await getValue("b")).toBeNull();
  });
  it("can be saved and taken only once, also by ten requests at the same moment", async () => {
    expect((await ten(() => saveValueOnce("once", "1", 60))).filter(Boolean)).toHaveLength(1);
    expect((await ten(() => takeValue("once"))).filter(Boolean)).toHaveLength(1);
    await saveValue("old", "1", 60);
    await TemporaryValue.updateOne({ _id: "old" }, { $set: { expiresAt: past() } });
    expect((await ten(() => saveValueOnce("old", "2", 60))).filter(Boolean)).toHaveLength(1);
    expect(await getValue("old")).toBe("2");
  });
  it("count every request, and the time starts with the first one", async () => {
    const counts = (await ten(() => addToCount("n", 100))).map((r) => r.count).sort((a, b) => a - b);
    expect(counts).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect((await addToCount("n", 9999)).secondsLeft).toBeLessThanOrEqual(100);
    await TemporaryValue.updateOne({ _id: "n" }, { $set: { expiresAt: past() } });
    expect(await addToCount("n", 50)).toEqual({ count: 1, secondsLeft: 50 });
  });
  it("have the index that clears them", async () => {
    const indexes = await TemporaryValue.collection.indexes();
    expect(indexes.find((i) => i.key.expiresAt)?.expireAfterSeconds).toBe(0);
  });
});

describe("jobs", () => {
  const waiting = (over: object = {}) => PortalJob.create({ name: "makeReceipt", payload: { orderId: "none" }, ...over });

  it("are taken by one worker only", async () => {
    await waiting();
    expect((await ten(() => takeJob())).filter(Boolean)).toHaveLength(1);
  });
  it("wait for their time and run in order", async () => {
    await waiting({ runAt: new Date(Date.now() + 60_000) });
    const second = await waiting({ runAt: past(1000) });
    const first = await waiting({ runAt: past(5000) });
    expect((await takeJob())?._id).toEqual(first._id);
    expect((await takeJob())?._id).toEqual(second._id);
    expect(await takeJob()).toBeNull();
  });
  it("are tried again later and then completed", async () => {
    const { _id } = await waiting();
    const run = vi.spyOn(handlers, "handleJob").mockRejectedValueOnce(new Error("short outage"));
    const failed = vi.spyOn(handlers, "handleFailedJob");
    expect(await runJob((await takeJob())!)).toBeGreaterThan(0);
    expect(await PortalJob.findById(_id).lean()).toMatchObject({ status: "waiting", attemptCount: 1 });
    expect(await takeJob()).toBeNull();
    expect(await runJob((await takeJob(_id))!)).toBeNull();
    const done = await PortalJob.findById(_id).lean();
    expect(done).toMatchObject({ status: "completed", deleteAt: expect.any(Date) });
    expect(done?.lockId).toBeUndefined();
    expect(run).toHaveBeenCalledTimes(2);
    expect(failed).not.toHaveBeenCalled();
  });
  it("are taken over when their worker stopped, and the old worker can't change them any more", async () => {
    const { _id } = await waiting();
    const old = (await takeJob())!;
    expect(await takeJob()).toBeNull();
    await PortalJob.updateOne({ _id }, { $set: { lockedUntil: past() } });
    const next = (await takeJob())!;
    expect(next).toMatchObject({ _id, attemptCount: 2 });
    await runJob(old);
    expect(await PortalJob.findById(_id).lean()).toMatchObject({ status: "running", lockId: next.lockId });
  });
  it("give the credits back when the worker stopped every time, and when that fails once too", async () => {
    const { id } = await makeCandidate();
    await giveTestCredits(id, 100);
    const resume = await Resume.create({ candidateId: id, fileName: "cv.pdf", contentType: "application/pdf", size: 1, storageKey: "resumes/x.pdf", status: "processing" });
    await withTransaction((session) => reserveCredits({ candidateId: id, credits: 20, jobId: resume._id, description: "Resume review" }, session));
    await PortalJob.create({ name: "readResume", payload: { resumeId: String(resume._id) }, status: "running", attemptCount: MAX_ATTEMPTS, lockId: "gone", lockedUntil: past() });
    expect(await findAvailable(id)).toBe(80);

    const run = vi.spyOn(handlers, "handleJob");
    vi.spyOn(handlers, "handleFailedJob").mockRejectedValueOnce(new Error("database away"));
    await expect(runJob((await takeJob())!)).rejects.toThrow("database away");
    await PortalJob.updateMany({}, { $set: { lockedUntil: past() } });
    expect(await runJob((await takeJob())!)).toBeNull();
    expect(run).not.toHaveBeenCalled();
    expect(await findAvailable(id)).toBe(100);
    expect((await PortalJob.findOne().lean())?.status).toBe("failed");
    expect((await Resume.findById(resume._id).lean())?.status).toBe("failed");
  });
  it("of a transaction start after it, and don't exist when it fails", async () => {
    const run = vi.spyOn(handlers, "handleJob");
    const save = (fail: boolean) => withTransaction(async (session) => {
      await addJob("makeReceipt", { orderId: "none" }, { session });
      expect(run).not.toHaveBeenCalled();
      if (fail) throw new Error("stopped");
    });
    await expect(save(true)).rejects.toThrow("stopped");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await PortalJob.countDocuments()).toBe(0);
    expect(run).not.toHaveBeenCalled();
    await save(false);
    await vi.waitFor(async () => expect((await PortalJob.findOne().lean())?.status).toBe("completed"));
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("with the same key are stored once", async () => {
    await ten(() => addJob("cleanUp", {}, { uniqueKey: "cleanUp:slot" }));
    expect(await PortalJob.countDocuments()).toBe(1);
    await vi.waitFor(async () => expect((await PortalJob.findOne().lean())?.status).toBe("completed"));
  });
  it("hold only IDs, never the message or the address", async () => {
    await rm(".data/outbox/email-team_example.com.txt", { force: true });
    await saveContactMessage({ topic: "other", name: "Priya", email: "priya@example.com", message: "Please help me with my plan." } as never, new Headers());
    const jobs = await PortalJob.find().lean();
    expect(jobs).toMatchObject([{ name: "sendContactEmail", payload: { messageId: expect.stringMatching(/^[0-9a-f]{24}$/) } }]);
    expect(JSON.stringify(jobs)).not.toMatch(/Priya|priya@|help me|team@/);
    await vi.waitFor(async () => expect(await readFile(".data/outbox/email-team_example.com.txt", "utf8")).toContain("Please help me with my plan."));
  });
});
