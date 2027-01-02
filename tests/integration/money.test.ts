import { afterEach, describe, expect, it, vi } from "vitest";
import { CreditLedger } from "@/modules/credit/credit-ledger.model";
import { Payment } from "@/modules/payment/payment.model";
import { Plan } from "@/modules/subscription/plan.model";
import { Subscription } from "@/modules/subscription/subscription.model";
import { WebhookEvent } from "@/modules/payment/webhook-event.model";
import { clearBalanceCache, getBalance, grant, reserve, reverse, reverseExpired, settle } from "@/modules/credit/credit.controller";
import { handleWebhook, startOrder } from "@/modules/payment/payment.controller";
import { getSubscription, renewDue, startFreePlan } from "@/modules/subscription/subscription.controller";
import { code, makeCandidate, withDatabase } from "./helpers";

withDatabase();
const give = (candidateId: string, amount: number) => grant({ candidateId, type: "purchase", amount, reason: "test", sourceKey: `t:${candidateId}:${amount}` });

describe("credits", () => {
  it("never lets parallel requests spend the same credits twice", async () => {
    const { id } = await makeCandidate();
    await give(id, 50);
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => code(reserve({ candidateId: id, amount: 20, reason: "x", key: `k${i}` }))));
    expect(results.filter((r) => r === "OK")).toHaveLength(2);
    expect(results.filter((r) => r === "INSUFFICIENT_CREDITS")).toHaveLength(6);
    expect(await getBalance(id)).toBe(10);
  });
  it("charges once for a repeated key, even at the same moment", async () => {
    const { id } = await makeCandidate();
    await give(id, 50);
    const made = await Promise.all(Array.from({ length: 4 }, () => reserve({ candidateId: id, amount: 20, reason: "x", key: "same" })));
    expect(new Set(made.map((m) => m.reservationId)).size).toBe(1);
    expect(await getBalance(id)).toBe(30);
  });
  it("gives credits back once, and never after they are settled", async () => {
    const { id } = await makeCandidate();
    await give(id, 50);
    const a = await reserve({ candidateId: id, amount: 20, reason: "x", key: "a" });
    expect(await reverse(a.reservationId, "failed")).toBe(true);
    expect(await reverse(a.reservationId, "failed")).toBe(false);
    expect(await getBalance(id)).toBe(50);
    const b = await reserve({ candidateId: id, amount: 20, reason: "x", key: "b" });
    await settle(b.reservationId);
    expect(await reverse(b.reservationId, "late")).toBe(false);
    expect(await getBalance(id)).toBe(30);
  });
  it("returns holds that ran out of time", async () => {
    const { id } = await makeCandidate();
    await give(id, 50);
    await reserve({ candidateId: id, amount: 20, reason: "x", key: "slow", holdMin: 30 });
    await reverseExpired(new Date(Date.now() + 29 * 60_000));
    expect(await getBalance(id)).toBe(30);
    await reverseExpired(new Date(Date.now() + 31 * 60_000));
    expect(await getBalance(id)).toBe(50);
  });
});

describe("payments", () => {
  const event = (orderId: string, amount: number, status = "SUCCESS") => ({ type: "PAYMENT_WEBHOOK", data: { order: { order_id: orderId }, payment: { cf_payment_id: "1", payment_status: status, payment_amount: amount, payment_currency: "INR" } } });
  async function order(candidateId: string, orderId: string) {
    await Payment.create({ candidateId, orderId, planCode: "plus", planName: "Plus", kind: "plan", amountPaise: 49900, credits: 120 });
  }

  it("grants a plan once, however often the webhook arrives", async () => {
    const { id } = await makeCandidate();
    await order(id, "o1");
    await Promise.all([handleWebhook("e1", event("o1", 499)), handleWebhook("e1", event("o1", 499)), handleWebhook("e2", event("o1", 499))]);
    expect(await handleWebhook("e1", event("o1", 499))).toBe(false);
    await clearBalanceCache(id);
    expect(await getBalance(id)).toBe(120);
    expect((await getSubscription(id)).plan.code).toBe("plus");
    expect(await CreditLedger.countDocuments({ candidateId: id })).toBe(1);
    expect(await WebhookEvent.countDocuments({ orderId: "o1" })).toBe(2);
  });
  it("grants nothing for a wrong amount or a failed payment", async () => {
    const { id } = await makeCandidate();
    await order(id, "o2");
    await handleWebhook("e3", event("o2", 1));
    await handleWebhook("e4", event("o2", 499, "FAILED"));
    expect(await getBalance(id)).toBe(0);
    expect((await Payment.findOne({ orderId: "o2" }).lean())?.status).toBe("pending");
  });
});

describe("starting a payment", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    await Plan.deleteMany({});
  });
  it("sends the server's price, and brings the candidate back into the portal", async () => {
    await Plan.create({ code: "sample", kind: "plan", name: "Sample", pricePaise: 19900, monthlyCredits: 10, features: [], active: true });
    const { candidate } = await makeCandidate();
    const cashfree = vi.fn(async (_url: string, init: RequestInit) => Response.json({ payment_session_id: "session", sent: init.body }));
    vi.stubGlobal("fetch", cashfree);
    const { orderId } = await startOrder(candidate, "sample", "9876543210");
    const sent = JSON.parse(String(cashfree.mock.calls[0]![1].body));
    expect(sent).toMatchObject({ order_id: orderId, order_amount: 199, order_currency: "INR" });
    expect(sent.order_meta).toEqual({ return_url: `http://localhost:3000/candidate/billing/return?order=${orderId}`, notify_url: "http://localhost:3000/api/webhooks/cashfree" });
  });
});

describe("monthly renewal", () => {
  it("adds the free credits once per month and ends an unpaid plan", async () => {
    const { id } = await makeCandidate();
    await startFreePlan(id);
    await startFreePlan(id);
    expect(await getBalance(id)).toBe(60);
    const later = new Date(Date.now() + 40 * 24 * 3600_000);
    await Subscription.updateOne({ candidateId: id }, { $set: { planCode: "plus" } });
    expect(await renewDue(later)).toBeGreaterThanOrEqual(1); // people from the tests above are due too
    expect(await renewDue(later)).toBe(0);
    expect(await getBalance(id)).toBe(120);
    expect((await getSubscription(id)).plan.code).toBe("free");
  });
});
