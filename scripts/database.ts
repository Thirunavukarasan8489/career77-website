import mongoose from "mongoose";
import { createIndexes } from "@/config/database-indexes";
import { connectDatabase } from "@/config/database";
import { CreditCost } from "@/modules/subscription/credit-cost.model";
import { Plan } from "@/modules/subscription/plan.model";
import { TrainingModule } from "@/modules/training/training-module.model";
import content from "@/content/plans.json";
import training from "@/content/training.json";

/** `indexes` creates missing indexes. `seed` adds plans, credit costs and lessons that do not exist yet. Neither changes existing rows. */
async function main() {
  const command = process.argv[2];
  await connectDatabase();
  if (command === "indexes") console.log(`Indexes ready for ${(await createIndexes()).length} collections.`);
  else if (command === "seed") {
    let added = 0;
    for (const p of content.plans) added += (await Plan.updateOne({ code: p.code }, { $setOnInsert: { ...p, active: true } }, { upsert: true })).upsertedCount;
    for (const [order, c] of content.costs.entries()) added += (await CreditCost.updateOne({ key: c.key }, { $setOnInsert: { ...c, order } }, { upsert: true })).upsertedCount;
    for (const [order, t] of training.entries()) added += (await TrainingModule.updateOne({ slug: t.slug }, { $setOnInsert: { ...t, order, published: true } }, { upsert: true })).upsertedCount;
    console.log(`Added ${added} rows. Prices and credits stay empty until someone sets them.`);
  } else {
    console.error("Use: npm run db:indexes or npm run db:seed");
    process.exitCode = 1;
  }
  await mongoose.disconnect();
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
