import "server-only";
import { Schema } from "mongoose";
import { isDuplicateKey, op } from "@/config/database";
import { defineModel } from "./define-model";

/** Codes, sign-in tries and request counters. MongoDB removes each one some time after it has ended. */
interface TemporaryValueDoc {
  _id: string;
  value?: string;
  count?: number;
  expiresAt: Date;
}

const schema = new Schema<TemporaryValueDoc>(
  { _id: { type: String, required: true }, value: String, count: Number, expiresAt: { type: Date, required: true } },
  { collection: "temporaryValues", versionKey: false },
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const TemporaryValue = defineModel<TemporaryValueDoc>("TemporaryValue", schema);

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000);
// MongoDB clears ended values only once a minute, so every read checks the time too.
const isValid = (row: TemporaryValueDoc | null): row is TemporaryValueDoc => row !== null && row.expiresAt > new Date();

export async function saveValue(key: string, value: string, seconds: number): Promise<void> {
  await TemporaryValue.updateOne({ _id: key }, { $set: { value, expiresAt: inSeconds(seconds) } }, { upsert: true });
}

/** Returns false when the key is already in use. Of several requests at once, only one gets true. */
export async function saveValueOnce(key: string, value: string, seconds: number): Promise<boolean> {
  try {
    // A valid row doesn't match, so MongoDB tries to add a second one and the unique _id refuses it.
    await TemporaryValue.updateOne({ _id: key, expiresAt: op({ $lte: new Date() }) }, { $set: { value, expiresAt: inSeconds(seconds) } }, { upsert: true });
    return true;
  } catch (err) {
    if (isDuplicateKey(err)) return false;
    throw err;
  }
}

export async function getValue(key: string): Promise<string | null> {
  const row = await TemporaryValue.findById(key).lean<TemporaryValueDoc>();
  return isValid(row) ? (row.value ?? null) : null;
}

/** Reads and deletes in one step, so of several requests at once only one gets the value. */
export async function takeValue(key: string): Promise<string | null> {
  const row = await TemporaryValue.findOneAndDelete({ _id: key }).lean<TemporaryValueDoc>();
  return isValid(row) ? (row.value ?? null) : null;
}

/** Seconds until the value ends, or 0 when there is none. */
export async function getSecondsLeft(key: string): Promise<number> {
  const row = await TemporaryValue.findById(key).select("expiresAt").lean<TemporaryValueDoc>();
  return isValid(row) ? Math.ceil((row.expiresAt.getTime() - Date.now()) / 1000) : 0;
}

export async function deleteValues(...keys: string[]): Promise<void> {
  await TemporaryValue.deleteMany({ _id: op({ $in: keys }) });
}

/** Adds one in a single step, so many requests at once are all counted. The time starts with the first one. */
export async function addToCount(key: string, seconds: number): Promise<{ count: number; secondsLeft: number }> {
  const now = new Date();
  const isRunning = { $gt: ["$expiresAt", now] };
  const change = [{ $set: { count: { $cond: [isRunning, { $add: ["$count", 1] }, 1] }, expiresAt: { $cond: [isRunning, "$expiresAt", inSeconds(seconds)] } } }];
  const add = () => TemporaryValue.findOneAndUpdate({ _id: key }, change, { upsert: true, returnDocument: "after", updatePipeline: true }).lean<TemporaryValueDoc>();
  // Two first requests at once can both try to add the row. The one that loses counts on the second try.
  const row = await add().catch((err: unknown) => {
    if (isDuplicateKey(err)) return add();
    throw err;
  });
  if (!row) throw new Error("count not saved");
  return { count: row.count ?? 1, secondsLeft: Math.max(1, Math.ceil((row.expiresAt.getTime() - Date.now()) / 1000)) };
}
