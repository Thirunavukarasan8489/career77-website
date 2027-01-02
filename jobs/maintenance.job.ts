import "server-only";
import { reverseExpired } from "@/modules/credit/credit.controller";
import { closeAbandoned } from "@/modules/interview/interview.controller";
import { paymentsConfigured } from "@/modules/payment/cashfree";
import { reconcile } from "@/modules/payment/payment.controller";
import { logger } from "@/config/logger";
import { renewDue } from "@/modules/subscription/subscription.controller";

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
