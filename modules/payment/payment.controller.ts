import "server-only";
import { isDuplicateKey, withTransaction, op } from "@/config/database";
import { Payment, type PaymentDoc } from "./payment.model";
import type { CandidateDoc } from "@/modules/candidate/candidate.model";
import { WebhookEvent } from "./webhook-event.model";
import { env } from "@/config/env";
import { rupees } from "@/lib/utils";
import { enqueue } from "@/jobs/queue";
import { recordActivity } from "@/modules/activity-log/activity-log.controller";
import { postCredit } from "@/modules/credit/credit-ledger";
import { clearBalanceCache } from "@/modules/credit/credit.controller";
import { notify } from "@/modules/notification/notification.controller";
import { AppError, notFound } from "@/utils/errors";
import { newId } from "@/utils/ids";
import { logger } from "@/config/logger";
import { downloadUrl } from "@/utils/storage";
import { getPlan } from "@/modules/subscription/plans";
import { activatePlan } from "@/modules/subscription/subscription.controller";
import { createOrder, fetchOrder } from "./cashfree";
import { candidatePath } from "@/lib/site";

/** The price comes from the plan on the server. The browser only says which plan. */
export async function startOrder(candidate: CandidateDoc, planCode: string, phone?: string) {
  const plan = await getPlan(planCode);
  if (!plan || plan.code === "free") throw notFound();
  if (!plan.pricePaise || plan.monthlyCredits === null) throw new AppError(503, "PRICE_NOT_SET", "This plan isn't on sale yet. Please check back soon.");
  const contact = candidate.phone ?? (phone ? `+91${phone.slice(-10)}` : undefined);
  if (!contact) throw new AppError(400, "PHONE_REQUIRED", "Add a mobile number for the payment.");

  const candidateId = String(candidate._id);
  const orderId = `c77_${Date.now().toString(36)}_${newId()}`;
  await Payment.create({ candidateId, orderId, planCode: plan.code, planName: plan.name, kind: plan.kind, amountPaise: plan.pricePaise, credits: plan.monthlyCredits });
  try {
    const order = await createOrder({
      orderId, amountPaise: plan.pricePaise, candidateId, phone: contact, email: candidate.email, name: candidate.name,
      returnUrl: `${env.SITE_URL}${candidatePath(`/billing/return?order=${orderId}`)}`,
      notifyUrl: `${env.SITE_URL}/api/webhooks/cashfree`,
    });
    await Payment.updateOne({ orderId }, { $set: { paymentSessionId: order.payment_session_id } });
    return { orderId, paymentSessionId: order.payment_session_id, mode: env.CASHFREE_ENV };
  } catch (err) {
    await Payment.updateOne({ orderId, status: "created" }, { $set: { status: "failed" } });
    if (err instanceof AppError) throw err;
    logger.error({ err, orderId }, "order creation failed");
    throw new AppError(502, "PAYMENT_START_FAILED", "We couldn't start the payment. You have not been charged.");
  }
}

export type PaymentView = { orderId: string; planName: string; amount: string; status: PaymentDoc["status"]; at: string; invoice: boolean };
const view = (p: PaymentDoc): PaymentView => ({
  orderId: p.orderId, planName: p.planName, amount: rupees(p.amountPaise), status: p.status, at: (p.paidAt ?? p.createdAt).toISOString(), invoice: Boolean(p.invoiceKey),
});

export async function getPayment(candidateId: string, orderId: string): Promise<PaymentView> {
  const p = await Payment.findOne({ orderId, candidateId }).lean<PaymentDoc>();
  if (!p) throw notFound();
  return view(p);
}

export async function receiptUrl(candidateId: string, orderId: string): Promise<string> {
  const p = await Payment.findOne({ orderId, candidateId, status: "paid" }).select("invoiceKey").lean();
  if (!p?.invoiceKey) throw notFound();
  return downloadUrl(p.invoiceKey, `career77-receipt-${orderId}.pdf`);
}

export async function listPayments(candidateId: string): Promise<PaymentView[]> {
  const rows = await Payment.find({ candidateId, status: op({ $ne: "created" }) }).sort({ createdAt: -1 }).limit(50).lean<PaymentDoc[]>();
  return rows.map(view);
}

/**
 * The one place that grants anything for money. It runs from a verified webhook or from Cashfree's own order status,
 * never from a browser redirect. Payment, plan and credits change together, once.
 */
export async function markPaid(orderId: string, paid: { amount: number; currency: string; gatewayPaymentId?: string }): Promise<boolean> {
  const done = await withTransaction(async (session) => {
    const p = await Payment.findOne({ orderId }).session(session ?? null).lean<PaymentDoc>();
    if (!p || p.status === "paid") return null;
    if (paid.currency !== "INR" || Math.round(paid.amount * 100) !== p.amountPaise) {
      logger.error({ orderId }, "paid amount does not match the order");
      return null;
    }
    const now = new Date();
    const res = await Payment.updateOne(
      { orderId, status: op({ $ne: "paid" }) },
      { $set: { status: "paid", paidAt: now, gatewayPaymentId: paid.gatewayPaymentId } },
      { session },
    );
    if (!res.modifiedCount) return null;
    const candidateId = String(p.candidateId);
    if (p.kind === "plan") await activatePlan(candidateId, p.planCode, now, session);
    if (p.credits > 0) {
      await postCredit(
        { candidateId, type: p.kind === "plan" ? "plan_allocation" : "purchase", amount: p.credits, reason: p.kind === "plan" ? `${p.planName} plan · monthly credits` : `${p.planName} top-up`, sourceKey: `pay:${orderId}` },
        session,
      );
    }
    return { candidateId, planName: p.planName };
  });
  if (!done) return false;
  await clearBalanceCache(done.candidateId);
  await recordActivity("payment.paid", done.candidateId, { orderId });
  await notify(done.candidateId, `Payment received. ${done.planName} is active.`, candidatePath("/billing"));
  await enqueue("invoice", { orderId });
  return true;
}

export type CashfreeEvent = {
  type?: string;
  data?: { order?: { order_id?: string }; payment?: { cf_payment_id?: string | number; payment_status?: string; payment_amount?: number; payment_currency?: string } };
};

/** Returns false for an event that was already handled. */
export async function handleWebhook(eventId: string, event: CashfreeEvent): Promise<boolean> {
  const orderId = event.data?.order?.order_id;
  const pay = event.data?.payment;
  if (await WebhookEvent.exists({ provider: "cashfree", eventId })) return false;

  if (orderId && pay?.payment_status === "SUCCESS") {
    await markPaid(orderId, { amount: Number(pay.payment_amount), currency: pay.payment_currency ?? "INR", gatewayPaymentId: String(pay.cf_payment_id ?? "") });
  } else if (orderId && pay?.payment_status === "FAILED") {
    // The same order can still be paid with another try, so it is only marked as waiting.
    await Payment.updateOne({ orderId, status: "created" }, { $set: { status: "pending" } });
  }
  // Recorded last: if handling throws, Cashfree's retry is processed again. markPaid itself is safe to repeat.
  try {
    await WebhookEvent.create({ provider: "cashfree", eventId, type: event.type ?? "unknown", orderId });
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return false;
  }
  return true;
}

/** Asks Cashfree about orders that never got a webhook. */
export async function reconcile(now = new Date()): Promise<number> {
  const rows = await Payment.find({ status: op({ $in: ["created", "pending"] }), createdAt: op({ $lt: new Date(now.getTime() - 10 * 60_000) }) })
    .sort({ createdAt: 1 }).limit(100).lean<PaymentDoc[]>();
  let fixed = 0;
  for (const p of rows) {
    try {
      const o = await fetchOrder(p.orderId);
      if (o.order_status === "PAID") {
        if (await markPaid(p.orderId, { amount: o.order_amount, currency: o.order_currency })) fixed++;
      } else if (["EXPIRED", "TERMINATED"].includes(o.order_status)) {
        await Payment.updateOne({ orderId: p.orderId, status: op({ $ne: "paid" }) }, { $set: { status: "failed" } });
      }
    } catch (err) {
      logger.warn({ err, orderId: p.orderId }, "reconcile skipped an order");
    }
  }
  return fixed;
}
