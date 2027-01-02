import "server-only";
import { randomUUID } from "node:crypto";
import type { ClientSession, QueryFilter } from "mongoose";
import { isDuplicateKey, op } from "@/config/database";
import { isProduction } from "@/config/env";
import { logger } from "@/config/logger";
import type { Id } from "@/utils/define-model";
import { PortalJob, type PortalJobDoc } from "./portal-job.model";

export type Jobs = {
  readResume: { resumeId: string };
  reviewResume: { versionId: string };
  makeResumePdf: { versionId: string };
  writeReport: { interviewId: string };
  sendReportEmail: { interviewId: string };
  makeReceipt: { orderId: string };
  sendContactEmail: { messageId: string };
  /** Unpaid orders and abandoned interviews. */
  cleanUp: Record<string, never>;
};
export type JobName = keyof Jobs;

export const MAX_ATTEMPTS = 4;
const LOCK_MS = 3 * 60_000;
const FIRST_RETRY_MS = isProduction ? 3000 : 500;
const KEEP_COMPLETED_MS = 3600_000;
const KEEP_FAILED_MS = 7 * 24 * 3600_000;

const fromNow = (ms: number) => new Date(Date.now() + ms);

/**
 * Saves a job for the worker. With a session, the job exists only if the rest of the transaction is saved too.
 * Outside production it starts at once, so no worker is needed there.
 */
export async function addJob<N extends JobName>(name: N, payload: Jobs[N], { uniqueKey, session }: { uniqueKey?: string; session?: ClientSession } = {}): Promise<void> {
  try {
    const [job] = await PortalJob.create([{ name, payload, uniqueKey }], { session });
    if (isProduction || !job) return;
    const start = () => void runUntilDone(job._id);
    if (session) session.once("ended", start); // after the transaction, because nobody can see the job before
    else start();
  } catch (err) {
    if (!uniqueKey || !isDuplicateKey(err)) throw err; // with a key, another server was first
  }
}

/** Takes one job that is due, or one whose worker stopped. Of several workers only one gets it. */
export function takeJob(id?: Id): Promise<PortalJobDoc | null> {
  const now = new Date();
  const isDue: QueryFilter<PortalJobDoc>[] = [id ? { status: "waiting" } : { status: "waiting", runAt: op({ $lte: now }) }, { status: "running", lockedUntil: op({ $lt: now }) }];
  return PortalJob.findOneAndUpdate(
    id ? { _id: id, $or: isDue } : { $or: isDue },
    { $set: { status: "running", lockId: randomUUID(), lockedUntil: fromNow(LOCK_MS) }, $inc: { attemptCount: 1 } },
    { sort: { runAt: 1 }, returnDocument: "after" },
  ).lean<PortalJobDoc>();
}

/** Runs a taken job. Returns the milliseconds to wait before the next try, or null when the job has ended. */
export async function runJob(job: PortalJobDoc): Promise<number | null> {
  const { handleJob, handleFailedJob, isPermanentError } = await import("./job-handlers");
  // The lock check stops a slow worker from changing a job that another one has taken over.
  const mine = { _id: job._id, lockId: job.lockId };
  const save = (set: Partial<PortalJobDoc>) => PortalJob.updateOne(mine, { $set: set, $unset: { lockId: 1, lockedUntil: 1 } });
  const renewal = setInterval(() => {
    PortalJob.updateOne(mine, { $set: { lockedUntil: fromNow(LOCK_MS) } }).catch((err: unknown) => logger.warn({ err, job: job.name }, "job lock not renewed"));
  }, LOCK_MS / 3);
  try {
    // More tries than allowed: the process stopped in the middle each time. Only the clean-up below is left to do.
    if (job.attemptCount > MAX_ATTEMPTS) throw new Error("the worker stopped during this job");
    await handleJob(job.name as JobName, job.payload);
    await save({ status: "completed", deleteAt: fromNow(KEEP_COMPLETED_MS) });
    return null;
  } catch (err) {
    logger.warn({ err, job: job.name, attempt: job.attemptCount }, "job failed");
    if (job.attemptCount < MAX_ATTEMPTS && !isPermanentError(err)) {
      const delay = FIRST_RETRY_MS * 2 ** (job.attemptCount - 1);
      await save({ status: "waiting", runAt: fromNow(delay) });
      return delay;
    }
    // If this fails too, the lock ends after some minutes and it is tried again. Held credits must not get lost.
    await handleFailedJob(job.name as JobName, job.payload, err);
    await save({ status: "failed", deleteAt: fromNow(KEEP_FAILED_MS) });
    return null;
  } finally {
    clearInterval(renewal);
  }
}

async function runUntilDone(id: Id): Promise<void> {
  try {
    for (;;) {
      const job = await takeJob(id);
      const delay = job && (await runJob(job));
      if (delay === null) return;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  } catch (err) {
    logger.error({ err }, "job could not be run");
  }
}
