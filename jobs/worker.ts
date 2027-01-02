import { Worker } from "bullmq";
import { connectMongo } from "@/config/database";
import { validateEnv } from "@/config/env";
import { logger } from "@/config/logger";
import { ATTEMPTS, QUEUE, queue, redisOptions, type JobName, type Jobs } from "./queue";
import { failJob, isPermanent, runJob } from "./run-job";

/** Entry for the second container: `node dist/jobs/worker.js`. */
async function main() {
  validateEnv();
  await connectMongo();
  const { UnrecoverableError } = await import("bullmq");

  const worker = new Worker(
    QUEUE,
    async (job) => {
      const name = job.name as JobName;
      const payload = job.data as Jobs[JobName];
      try {
        await runJob(name, payload);
      } catch (err) {
        const permanent = isPermanent(err);
        logger.warn({ err, job: name, attempt: job.attemptsMade + 1 }, "job failed");
        if (permanent || job.attemptsMade + 1 >= (job.opts.attempts ?? ATTEMPTS)) await failJob(name, payload, err);
        if (permanent) throw new UnrecoverableError("permanent");
        throw err;
      }
    },
    { connection: { ...redisOptions(), maxRetriesPerRequest: null }, concurrency: 5, lockDuration: 180_000 },
  );
  worker.on("error", (err) => logger.error({ err }, "worker error"));

  await (await queue()).upsertJobScheduler("maintenance", { every: 5 * 60_000 }, { name: "maintenance", data: {} });
  logger.info("worker started");

  const stop = async () => {
    await worker.close(); // lets running jobs finish
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

main().catch((err) => {
  logger.error({ err }, "worker could not start");
  process.exit(1);
});
