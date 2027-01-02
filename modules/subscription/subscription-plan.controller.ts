import "server-only";
import { cacheLife } from "next/cache";
import { connectDatabase } from "@/config/database";
import fallback from "@/content/plans.json";
import { listPublicCosts, type PublicCost } from "@/modules/credit/credit-costs";
import { SubscriptionPlan, type SubscriptionPlanDoc } from "./subscription-plan.model";
import type { PublicPlan } from "./subscription.types";

// The admin panel writes these rows, so a missing field must not break a page, and a row without a name is left out.
const toPublicPlan = (p: SubscriptionPlanDoc): PublicPlan => ({
  key: p.key,
  name: p.name,
  monthlyPriceInPaise: p.monthlyPriceInPaise ?? null,
  yearlyPriceInPaise: p.yearlyPriceInPaise ?? null,
  creditsOnSignUp: p.creditsOnSignUp ?? 0,
  creditsPerMonth: p.creditsPerMonth ?? 0,
  features: p.features ?? [],
});

/** The plans on sale now. Never cached, because money depends on them. */
export async function listPlans(): Promise<PublicPlan[]> {
  await connectDatabase();
  const rows = await SubscriptionPlan.find({ status: "active" }).sort({ sortOrder: 1, key: 1 }).lean<SubscriptionPlanDoc[]>();
  return rows.filter((p) => p.key && p.name).map(toPublicPlan);
}

/** One plan that is on sale now, with its ID. */
export async function findPlan(key: string): Promise<SubscriptionPlanDoc | null> {
  return SubscriptionPlan.findOne({ key, status: "active" }).lean<SubscriptionPlanDoc>();
}

/** For the public pages. A change in the admin panel shows after some minutes. */
export async function listPublicPlans(): Promise<{ plans: PublicPlan[]; costs: PublicCost[] }> {
  "use cache";
  cacheLife("minutes");
  // The build machine usually has no database, so the page then starts from texts without prices.
  const withoutPrices = { plans: fallback.plans as PublicPlan[], costs: [] };
  if (!process.env.MONGODB_URI) return withoutPrices;
  try {
    const [plans, costs] = await Promise.all([listPlans(), listPublicCosts()]);
    return plans.length ? { plans, costs } : withoutPrices;
  } catch {
    return withoutPrices;
  }
}
