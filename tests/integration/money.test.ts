import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Candidate } from "@/modules/candidate/candidate.model";
import { CreditBatch } from "@/modules/credit/credit-batch.model";
import { CreditLedgerEntry } from "@/modules/credit/credit-ledger-entry.model";
import { Payment } from "@/modules/payment/payment.model";
import { SubscriptionPlan } from "@/modules/subscription/subscription-plan.model";
import { Subscription } from "@/modules/subscription/subscription.model";
import { WebhookEvent } from "@/modules/payment/webhook-event.model";
import { handleWebhook, startOrder } from "@/modules/payment/payment.controller";
import { getCurrentPlan } from "@/modules/subscription/subscription.controller";
import { addTestData } from "@/scripts/test-data";
import { code, expectEqualCredits, findAvailable, makeCandidate, withDatabase } from "./helpers";

withDatabase();
beforeAll(async () => void (await addTestData()));
afterEach(expectEqualCredits);
describe("payments", () => {
  const event = (orderId: string, amount: number, status = "SUCCESS") => ({ type: "PAYMENT_WEBHOOK", data: { order: { order_id: orderId }, payment: { cf_payment_id: "1", payment_status: status, payment_amount: amount, payment_currency: "INR" } } });
  async function order(candidateId: string, orderId: string) {
    const plan = await SubscriptionPlan.findOne({ key: "plus" }).lean();
    return Payment.create({ candidateId, orderId, planId: plan!._id, planKey: "plus", planName: "Plus", amountPaise: 49900, credits: 120 });
  }

  it("grants a plan once, however often the webhook arrives", async () => {
    const { id } = await makeCandidate();
    const payment = await order(id, "o1");
    await Promise.all([handleWebhook("e1", event("o1", 499)), handleWebhook("e1", event("o1", 499)), handleWebhook("e2", event("o1", 499))]);
    expect(await handleWebhook("e1", event("o1", 499))).toBe(false);
    expect(await findAvailable(id)).toBe(120);
    expect(await getCurrentPlan(id)).toMatchObject({ key: "plus", name: "Plus", includedCredits: 120, endsAt: expect.any(String) });
    expect((await Candidate.findById(id).lean())?.currentPlanKey).toBe("plus");
    const entries = await CreditLedgerEntry.find({ candidateId: id }).lean();
    expect(entries.map((e) => e.idempotencyKey)).toEqual([expect.stringMatching(new RegExp(`^grant_${String(payment._id)}_\\d{4}-\\d\\d$`))]);
    const subscription = await Subscription.findOne({ candidateId: id }).lean();
    expect(subscription).toMatchObject({ status: "active", billingPeriod: "monthly", priceInPaise: 49900, creditsPerMonth: 120, paymentOrderId: payment._id });
    expect(await CreditBatch.find({ candidateId: id }).lean()).toMatchObject([{ source: "subscription", paymentOrderId: payment._id, expiresAt: subscription!.expiresAt }]);
    expect(await WebhookEvent.countDocuments({ orderId: "o1" })).toBe(2);
  });
  it("ends the old plan when the next one starts, and keeps the credits of both", async () => {
    const { id } = await makeCandidate();
    await order(id, "r1");
    await order(id, "r2");
    await Promise.all([handleWebhook("r1", event("r1", 499)), handleWebhook("r2", event("r2", 499))]);
    const rows = await Subscription.find({ candidateId: id }).lean();
    expect(rows.map((s) => s.status).sort()).toEqual(["active", "expired"]);
    expect(rows.find((s) => s.status === "expired")?.endedAt).toBeInstanceOf(Date);
    expect(await findAvailable(id)).toBe(240);
  });
  it("changes nothing when it stops before the credits are saved, and the next webhook finishes it", async () => {
    const { id } = await makeCandidate();
    await order(id, "s1");
    vi.spyOn(CreditLedgerEntry, "create").mockRejectedValueOnce(new Error("stopped") as never);
    await expect(handleWebhook("s1", event("s1", 499))).rejects.toThrow("stopped");
    expect((await Payment.findOne({ orderId: "s1" }).lean())?.status).toBe("created");
    expect(await getCurrentPlan(id)).toMatchObject({ key: "free", endsAt: null });
    await handleWebhook("s1", event("s1", 499));
    expect(await findAvailable(id)).toBe(120);
    vi.restoreAllMocks();
  });
  it("grants nothing for a wrong amount or a failed payment", async () => {
    const { id } = await makeCandidate();
    await order(id, "o2");
    await handleWebhook("e3", event("o2", 1));
    await handleWebhook("e4", event("o2", 499, "FAILED"));
    expect(await findAvailable(id)).toBe(0);
    expect((await Payment.findOne({ orderId: "o2" }).lean())?.status).toBe("pending");
  });
});

describe("starting a payment", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
  });
  it("sends the server's price, and brings the candidate back into the portal", async () => {
    await SubscriptionPlan.create({ key: "sample", name: "Sample", monthlyPriceInPaise: 19900, creditsPerMonth: 10, status: "active" });
    const { candidate } = await makeCandidate();
    const cashfree = vi.fn(async (_url: string, init: RequestInit) => Response.json({ payment_session_id: "session", sent: init.body }));
    vi.stubGlobal("fetch", cashfree);
    const { orderId } = await startOrder(candidate, "sample", "9876543210");
    const sent = JSON.parse(String(cashfree.mock.calls[0]![1].body));
    expect(sent).toMatchObject({ order_id: orderId, order_amount: 199, order_currency: "INR" });
    expect(sent.order_meta).toEqual({ return_url: `http://localhost:3000/candidate/billing/return?order=${orderId}`, notify_url: "http://localhost:3000/api/webhooks/cashfree" });
  });
  it("sells only plans that are active and have a price for a month", async () => {
    await SubscriptionPlan.create([{ key: "draft", name: "Draft", monthlyPriceInPaise: 19900 }, { key: "old", name: "Old", monthlyPriceInPaise: 19900, status: "archived" }, { key: "yearly", name: "Yearly", yearlyPriceInPaise: 99900, status: "active" }]);
    const { candidate } = await makeCandidate();
    const results = await Promise.all(["draft", "old", "free", "nothing", "yearly"].map((key) => code(startOrder(candidate, key, "9876543210"))));
    expect(results).toEqual(["NOT_FOUND", "NOT_FOUND", "NOT_FOUND", "NOT_FOUND", "PRICE_NOT_SET"]);
    expect(await Payment.countDocuments({ candidateId: candidate._id })).toBe(0);
  });
});
