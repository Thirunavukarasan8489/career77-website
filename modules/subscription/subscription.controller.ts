import "server-only";
import type { ClientSession } from "mongoose";
import { op } from "@/config/database";
import { formatIndiaMonth } from "@/lib/format";
import { Candidate } from "@/modules/candidate/candidate.model";
import { giveCredits } from "@/modules/credit/credit-ledger";
import type { Id } from "@/utils/define-model";
import { SubscriptionPlan } from "./subscription-plan.model";
import { CURRENT_STATUSES, Subscription } from "./subscription.model";
import { FREE_PLAN_KEY } from "./subscription.types";

const currentOnly = (candidateId: string) => ({ candidateId, status: op({ $in: [...CURRENT_STATUSES] }) });

export function addMonth(from: Date): Date {
  const d = new Date(from);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + 1);
  if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 January + 1 month is the last day of February
  return d;
}

/** `includedCredits` came with the plan: each month for a paid plan, once at sign-up for the Free plan. */
export type CurrentPlan = { key: string; name: string; includedCredits: number; endsAt: string | null };

export async function getCurrentPlan(candidateId: string): Promise<CurrentPlan> {
  const subscription = await Subscription.findOne(currentOnly(candidateId)).lean();
  const key = subscription?.planKey ?? FREE_PLAN_KEY;
  // Also an archived plan: whoever bought it keeps it.
  const plan = await SubscriptionPlan.findOne({ key }).select("name creditsOnSignUp").lean();
  return {
    key,
    name: plan?.name ?? "Free",
    includedCredits: subscription?.creditsPerMonth ?? plan?.creditsOnSignUp ?? 0,
    endsAt: subscription?.expiresAt.toISOString() ?? null,
  };
}

async function endCurrentSubscription(candidateId: string, now: Date, session: ClientSession): Promise<void> {
  await Subscription.updateOne(currentOnly(candidateId), { $set: { status: "expired", endedAt: now }, $unset: { nextCreditGrantAt: 1 } }, { session });
}

/** Starts one month of a paid plan with its credits. Runs in the transaction that marks the order as paid. */
export async function startSubscription(
  order: { candidateId: string; paymentOrderId: Id; planId: Id; planKey: string; priceInPaise: number; creditsPerMonth: number },
  now: Date,
  session: ClientSession,
): Promise<void> {
  const { candidateId, paymentOrderId, planKey, creditsPerMonth } = order;
  const expiresAt = addMonth(now);
  await endCurrentSubscription(candidateId, now, session);
  const [subscription] = await Subscription.create([{ ...order, billingPeriod: "monthly", startedAt: now, expiresAt }], { session });
  await Candidate.updateOne({ _id: candidateId }, { $set: { currentPlanKey: planKey } }, { session });
  await giveCredits(
    {
      candidateId, credits: creditsPerMonth, source: "subscription", sourceId: String(subscription?._id), description: "Monthly plan credits",
      paymentOrderId, expiresAt, idempotencyKey: `grant_${String(paymentOrderId)}_${formatIndiaMonth(now)}`,
    },
    session,
  );
}

/** For a deleted account. The row stays, because it belongs to a payment. */
export async function endSubscription(candidateId: string, session: ClientSession): Promise<void> {
  await endCurrentSubscription(candidateId, new Date(), session);
}
