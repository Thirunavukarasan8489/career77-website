import "server-only";
import { reverseExpired } from "@/modules/credit/credit.controller";
import { closeAbandonedInterviews } from "@/modules/interview/interview.controller";
import { isPaymentReady } from "@/modules/payment/cashfree";
import { checkOpenPayments } from "@/modules/payment/payment.controller";
import { logger } from "@/config/logger";
import { renewDue } from "@/modules/subscription/subscription.controller";

/** Each step is independent, so one failure does not stop the others. */
export async function cleanUp(): Promise<void> {
  const steps: Record<string, () => Promise<number>> = {
    interviews: closeAbandonedInterviews,
    credits: reverseExpired,
    renewals: renewDue,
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
