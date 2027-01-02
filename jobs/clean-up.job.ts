import "server-only";
import { closeAbandonedInterviews } from "@/modules/interview/interview.controller";
import { isPaymentReady } from "@/modules/payment/cashfree";
import { checkOpenPayments } from "@/modules/payment/payment.controller";
import { logger } from "@/config/logger";

/** Each step is independent, so one failure does not stop the others. The admin worker ends plans, credits and long holds. */
export async function cleanUp(): Promise<void> {
  const steps: Record<string, () => Promise<number>> = {
    interviews: closeAbandonedInterviews,
    ...(isPaymentReady() ? { payments: checkOpenPayments } : {}),
  };
  for (const [step, fn] of Object.entries(steps)) {
    try {
      const n = await fn();
      if (n) logger.info({ step, n }, "clean-up");
    } catch (err) {
      logger.error({ err, step }, "clean-up step failed");
    }
  }
}
