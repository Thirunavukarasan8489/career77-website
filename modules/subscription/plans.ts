import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectMongo } from "@/config/database";
import { CreditCost } from "./credit-cost.model";
import { Plan } from "./plan.model";
import fallback from "@/content/plans.json";
import samples from "@/content/sample-credits.json";
import { isProduction } from "@/config/env";
import { AppError } from "@/utils/errors";
import type { CostKey, PublicCost, PublicPlan } from "./subscription.types";

export const PLANS_TAG = "plans";

const fallbackPlans = fallback.plans as PublicPlan[];

// The admin side writes these records, so a missing field must not break a page, and a record without a name is left out.
async function readPlans(): Promise<PublicPlan[]> {
  await connectMongo();
  const rows = await Plan.find({ active: true }).sort({ order: 1 }).lean();
  return rows
    .filter((p) => p.code && p.name)
    .map((p) => ({ code: p.code, kind: p.kind ?? "plan", name: p.name, pricePaise: p.pricePaise ?? null, monthlyCredits: p.monthlyCredits ?? null, features: p.features ?? [], voice: p.voice ?? false }));
}

async function readCosts(): Promise<PublicCost[]> {
  await connectMongo();
  const rows = await CreditCost.find().sort({ order: 1 }).lean();
  return rows.filter((c) => c.key && c.label).map((c) => ({ key: c.key, label: c.label, credits: c.credits ?? null, plans: c.plans ?? [] }));
}

/** For the static marketing pages. The admin side clears the "plans" tag when plans change. */
export async function getPublicPlans(): Promise<{ plans: PublicPlan[]; costs: PublicCost[] }> {
  "use cache";
  cacheTag(PLANS_TAG);
  cacheLife("hours");
  // The build machine usually has no database, so the page then starts from the checked-in placeholders.
  if (!process.env.MONGODB_URI) return { plans: fallbackPlans, costs: fallback.costs };
  try {
    const [plans, costs] = await Promise.all([readPlans(), readCosts()]);
    return { plans: plans.length ? plans.filter((p) => p.kind === "plan") : fallbackPlans, costs: costs.length ? costs : fallback.costs };
  } catch {
    cacheLife("minutes");
    return { plans: fallbackPlans, costs: fallback.costs };
  }
}

/** Live values for the portal and for payments. Never cached, because money depends on them. */
export async function getPlans(): Promise<PublicPlan[]> {
  const rows = await readPlans();
  const plans = rows.length ? rows : fallbackPlans;
  if (isProduction) return plans;
  const sample = samples.monthlyCredits as Record<string, number>;
  return plans.map((p) => ({ ...p, monthlyCredits: p.monthlyCredits ?? sample[p.code] ?? null }));
}

export async function getPlan(code: string): Promise<PublicPlan | null> {
  return (await getPlans()).find((p) => p.code === code) ?? null;
}

export async function findCost(key: CostKey): Promise<number | null> {
  const row = await CreditCost.findOne({ key }).lean();
  return row?.credits ?? (isProduction ? null : samples.costs[key]);
}

/** Refuses to run a tool whose price has not been set, instead of guessing one. */
export async function getCost(key: CostKey): Promise<number> {
  const cost = await findCost(key);
  if (cost === null) throw new AppError(503, "COST_NOT_SET", "This tool isn't open yet. Please check back soon.");
  return cost;
}
