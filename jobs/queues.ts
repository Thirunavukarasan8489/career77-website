import "server-only";
import type { Queue } from "bullmq";
import { env, isProduction } from "@/lib/env";
import { logger } from "@/server/shared/logger";

export type Jobs = {
  resumeParse: { resumeId: string };
  resumeAnalyse: { versionId: string };
  interviewReport: { interviewId: string };
  pdfExport: { versionId: string };
  email: { to: string; subject: string; text: string; html?: string };
  invoice: { orderId: string };
  /** Expired credit holds, monthly renewals, unpaid orders and abandoned interviews. */
  maintenance: Record<string, never>;
};
export type JobName = keyof Jobs;

export const QUEUE = "career77";
export const ATTEMPTS = 4;

/** BullMQ parses the URL itself here, so web and worker always connect the same way. */
export function redisOptions() {
  if (!env.REDIS_URL) throw new Error("REDIS_URL is not set");
  const u = new URL(env.REDIS_URL);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username ? decodeURIComponent(u.username) : undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: Number(u.pathname.slice(1) || 0),
    ...(u.protocol === "rediss:" ? { tls: {} } : {}),
  };
}

const g = globalThis as unknown as { __queue?: Promise<Queue> };
export function queue(): Promise<Queue> {
  return (g.__queue ??= import("bullmq").then(({ Queue: Q }) => new Q(QUEUE, { connection: redisOptions() })));
}

export async function enqueue<N extends JobName>(name: N, payload: Jobs[N]): Promise<void> {
  if (!env.REDIS_URL) {
    if (isProduction) throw new Error("REDIS_URL is required in production.");
    void runInline(name, payload); // development only: no worker process is needed
    return;
  }
  const q = await queue();
  await q.add(name, payload, {
    attempts: ATTEMPTS,
    backoff: { type: "exponential", delay: 3000 },
    removeOnComplete: { age: 3600, count: 1000 },
    // An email job holds an address and a message, so failures are not kept for long either.
    removeOnFail: { age: name === "email" ? 3600 : 7 * 24 * 3600 },
  });
}

async function runInline<N extends JobName>(name: N, payload: Jobs[N]): Promise<void> {
  const { runJob, failJob, isPermanent } = await import("./run");
  for (let attempt = 1; ; attempt++) {
    try {
      return await runJob(name, payload);
    } catch (err) {
      logger.warn({ err, job: name, attempt }, "job failed");
      if (attempt >= 3 || isPermanent(err)) return failJob(name, payload, err).catch((e) => logger.error({ err: e, job: name }, "job failure handler failed"));
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}
