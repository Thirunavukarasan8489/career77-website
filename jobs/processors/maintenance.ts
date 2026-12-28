import "server-only";
import { reverseExpired } from "@/server/credits/service";
import { closeAbandoned } from "@/server/interview/service";
import { paymentsConfigured } from "@/server/payment/cashfree";
import { reconcile } from "@/server/payment/service";
import { logger } from "@/server/shared/logger";
import { renewDue } from "@/server/subscription/service";

/** Each step is independent, so one failure does not stop the others. */
export async function maintenance(): Promise<void> {
  const steps: Record<string, () => Promise<number>> = {
    interviews: closeAbandoned,
    credits: reverseExpired,
    renewals: renewDue,
    ...(paymentsConfigured() ? { payments: reconcile } : {}),
  };
  for (const [step, fn] of Object.entries(steps)) {
    try {
      const n = await fn();
      if (n) logger.info({ step, n }, "maintenance");
    } catch (err) {
      logger.error({ err, step }, "maintenance step failed");
    }
  }
}
