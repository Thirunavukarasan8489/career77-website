import { setTimeout as wait } from "node:timers/promises";
import { connectDatabase } from "@/config/database";
import { validateEnv } from "@/config/env";
import { logger } from "@/config/logger";
import { addJob, runJob, takeJob } from "./job-queue";

const JOBS_AT_ONCE = 5;
const IDLE_MS = 1000;
const CLEAN_UP_EVERY_MS = 5 * 60_000;

const running = new Set<Promise<unknown>>();
let isStopping = false;
let lastCleanUp = "";

/** The time slot is part of the key, so any number of workers adds the job only once. */
async function addCleanUp(): Promise<void> {
  const slot = new Date(Math.floor(Date.now() / CLEAN_UP_EVERY_MS) * CLEAN_UP_EVERY_MS).toISOString();
  if (slot === lastCleanUp) return;
  await addJob("cleanUp", {}, { uniqueKey: `cleanUp:${slot}` });
  lastCleanUp = slot;
}

async function startNextJob(): Promise<boolean> {
  const job = await takeJob();
  if (!job) return false;
  const work: Promise<unknown> = runJob(job)
    .catch((err: unknown) => logger.error({ err, job: job.name }, "job could not be finished"))
    .finally(() => running.delete(work));
  running.add(work);
  return true;
}

/** Entry for the second container: `node dist/jobs/job-worker.js`. */
async function main() {
  validateEnv();
  await connectDatabase();
  const stop = () => {
    isStopping = true;
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  logger.info("worker started");

  while (!isStopping) {
    let hasStarted = false;
    try {
      await addCleanUp();
      hasStarted = running.size < JOBS_AT_ONCE && (await startNextJob());
    } catch (err) {
      logger.error({ err }, "worker error"); // a short database outage must not stop the worker
    }
    if (!hasStarted) await wait(IDLE_MS);
  }
  await Promise.allSettled(running);
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err }, "worker could not start");
  process.exit(1);
});
