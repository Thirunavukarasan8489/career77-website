import mongoose from "mongoose";
import { createIndexes } from "@/config/database-indexes";
import { connectDatabase } from "@/config/database";
import { TrainingModule } from "@/modules/training/training-module.model";
import training from "@/content/training.json";
import { addTestData } from "./test-data";

async function addTrainingModules(): Promise<number> {
  await connectDatabase();
  let added = 0;
  for (const [order, t] of training.entries()) added += (await TrainingModule.updateOne({ slug: t.slug }, { $setOnInsert: { ...t, order, published: true } }, { upsert: true })).upsertedCount;
  return added;
}

const commands: Record<string, () => Promise<string>> = {
  /** Creates missing indexes and changes nothing else. */
  indexes: async () => `Indexes ready for ${(await createIndexes()).length} collections.`,
  /** Adds lessons that don't exist yet. Plans and costs come from the admin panel. */
  seed: async () => `Added ${await addTrainingModules()} training modules.`,
  /** Invented plans, packs and costs, only for an empty database on this computer. */
  "test-data": async () => `Added ${await addTestData()} rows of test data. The prices are invented.`,
};

async function main() {
  const command = commands[process.argv[2] ?? ""];
  if (!command) throw new Error("Use: npm run db:indexes, npm run db:seed or npm run db:test-data");
  console.log(await command());
  await mongoose.disconnect();
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
