import { connectDatabase } from "@/config/database";
import { env } from "@/config/env";
import { CreditCost, type CreditCostDoc } from "@/modules/credit/credit-cost.model";
import { CreditPack, type CreditPackDoc } from "@/modules/credit-pack/credit-pack.model";
import { SubscriptionPlan, type SubscriptionPlanDoc } from "@/modules/subscription/subscription-plan.model";
import data from "./test-data.json";

/** Invented prices must never reach a database that someone else uses. */
export function checkTestDatabase(uri: string | undefined): void {
  const [, hosts = "", name = ""] = /^mongodb:\/\/(?:[^@/]*@)?([^/?]+)\/([^?]+)/.exec(uri ?? "") ?? [];
  const isLocal = hosts !== "" && hosts.split(",").every((host) => /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host));
  if (!isLocal) throw new Error("Test data is only for a database on this computer. MONGODB_URI names another address, or no database.");
  if (name.startsWith("career77_")) throw new Error(`"${name}" belongs to the admin panel. Use a database of this app, such as career77-website.`);
}

/** Adds the plans, packs and costs for testing. It stops when the database has any already. */
export async function addTestData(): Promise<number> {
  checkTestDatabase(env.MONGODB_URI);
  await connectDatabase();
  const models = [SubscriptionPlan, CreditPack, CreditCost] as const;
  const counts = await Promise.all(models.map((model) => model.estimatedDocumentCount()));
  if (counts.some((count) => count > 0)) throw new Error("This database has plans, packs or costs already. Nothing was changed.");
  await SubscriptionPlan.create(data.plans as Partial<SubscriptionPlanDoc>[]);
  await CreditPack.create(data.packs as Partial<CreditPackDoc>[]);
  await CreditCost.create(data.costs as Partial<CreditCostDoc>[]);
  return data.plans.length + data.packs.length + data.costs.length;
}
