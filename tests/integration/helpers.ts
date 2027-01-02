import mongoose from "mongoose";
import { afterAll, beforeAll } from "vitest";
import { createIndexes } from "@/config/database-indexes";
import { User, type UserDoc } from "@/modules/candidate/user.model";

/** Each file gets its own database, so files can run side by side. */
export function withDatabase() {
  beforeAll(async () => {
    const uri = new URL(process.env.TEST_MONGO_URI ?? "");
    uri.pathname = `/t_${Math.random().toString(36).slice(2)}`;
    process.env.MONGODB_URI = uri.toString();
    await createIndexes();
  }, 60_000);
  afterAll(async () => {
    await mongoose.connection.db?.dropDatabase();
    await mongoose.disconnect();
  });
}

let n = 0;
export async function makeUser(over: Partial<UserDoc> = {}): Promise<{ id: string; user: UserDoc }> {
  const doc = await User.create({ name: "Test Person", email: `p${n++}@example.com`, targetRole: "Frontend Developer", level: "mid", onboardedAt: new Date(), ...over });
  return { id: String(doc._id), user: doc.toObject<UserDoc>() };
}
export const status = (p: Promise<unknown>) => p.then(() => 200, (e: { status?: number }) => e.status ?? e);
export const code = (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code ?? e);
