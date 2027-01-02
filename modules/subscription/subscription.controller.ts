import "server-only";
import type { ClientSession } from "mongoose";
import { isDuplicateKey, op } from "@/config/database";
import { Subscription } from "./subscription.model";
import { grant } from "@/modules/credit/credit.controller";
import { AppError } from "@/utils/errors";
import { getPlan } from "./plans";
import type { PublicPlan } from "./subscription.types";

export function addMonth(from: Date): Date {
  const d = new Date(from);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + 1);
  if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 January + 1 month is the last day of February
  return d;
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

async function allocate(userId: string, plan: PublicPlan, periodStart: Date): Promise<void> {
  if (!plan.monthlyCredits) return;
  await grant({
    userId,
    type: "plan_allocation",
    amount: plan.monthlyCredits,
    reason: `${plan.name} plan · monthly credits`,
    sourceKey: `alloc:${userId}:${plan.code}:${dayKey(periodStart)}`,
  });
}

export async function startFreePlan(userId: string): Promise<void> {
  const now = new Date();
  try {
    await Subscription.create({ userId, planCode: "free", periodStart: now, periodEnd: addMonth(now) });
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return;
  }
  const plan = await getPlan("free");
  if (plan) await allocate(userId, plan, now);
}

export type SubscriptionView = { plan: PublicPlan; renews: string; cancelAtPeriodEnd: boolean };

export async function getSubscription(userId: string): Promise<SubscriptionView> {
  const sub = await Subscription.findOne({ userId }).lean();
  const active = sub && (sub.planCode === "free" || sub.periodEnd > new Date());
  const plan = (await getPlan(active ? sub.planCode : "free")) ?? (await getPlan("free"));
  if (!plan) throw new Error("free plan missing");
  return { plan, renews: (sub?.periodEnd ?? addMonth(new Date())).toISOString(), cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false };
}

export async function assertVoicePlan(userId: string): Promise<void> {
  const { plan } = await getSubscription(userId);
  if (!plan.voice) throw new AppError(403, "PLAN_REQUIRED", "Voice interviews are part of Plus and Pro.");
}

/** Called inside the payment transaction. Credits are posted by the payment module in the same transaction. */
export async function activatePlan(userId: string, planCode: string, now: Date, session?: ClientSession): Promise<void> {
  await Subscription.updateOne(
    { userId },
    { $set: { planCode, status: "active", periodStart: now, periodEnd: addMonth(now), cancelAtPeriodEnd: false } },
    { upsert: true, session },
  );
}

export async function setCancel(userId: string, cancel: boolean): Promise<void> {
  await Subscription.updateOne({ userId, planCode: op({ $ne: "free" }) }, { $set: { cancelAtPeriodEnd: cancel } });
}

/**
 * Starts the next period for everyone whose month has ended. Orders are one month at a time, so an unpaid
 * paid plan returns to Free. The filter on periodEnd stops two workers from renewing the same person twice.
 */
export async function renewDue(now = new Date()): Promise<number> {
  const due = await Subscription.find({ status: "active", periodEnd: op({ $lte: now }) }).limit(500).lean();
  const free = await getPlan("free");
  let n = 0;
  for (const s of due) {
    // Credits first: the grant is keyed to the old period end, so a crash and re-run cannot skip or repeat it.
    if (free) await allocate(String(s.userId), free, s.periodEnd);
    const res = await Subscription.updateOne(
      { _id: s._id, periodEnd: s.periodEnd },
      { $set: { planCode: "free", periodStart: now, periodEnd: addMonth(now), cancelAtPeriodEnd: false } },
    );
    n += res.modifiedCount;
  }
  return n;
}
