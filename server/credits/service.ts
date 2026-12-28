import "server-only";
import { withTransaction, op } from "@/db/mongo";
import { CreditLedger, type LedgerType } from "@/db/models/creditLedger";
import { IdempotencyKey } from "@/db/models/idempotencyKey";
import { kv } from "@/db/redis";
import { AppError } from "@/server/shared/errors";
import { logger } from "@/server/shared/logger";
import { lockUserLedger, postCredit, sumBalance } from "./ledger";

const cacheKey = (userId: string) => `credits:${userId}`;
export const clearBalanceCache = (userId: string) => kv().del(cacheKey(userId));

/** A read-only shortcut for display. reserve() always recounts the ledger. */
export async function getBalance(userId: string): Promise<number> {
  const cached = await kv().get(cacheKey(userId));
  if (cached !== null) return Number(cached);
  const total = await sumBalance(userId);
  await kv().set(cacheKey(userId), String(total), 30);
  return total;
}

/** Holds credits before an AI step. The same key returns the same reservation, so a retry never charges twice. */
export async function reserve(opts: { userId: string; amount: number; reason: string; key: string; holdMin?: number }): Promise<{ reservationId: string; reused: boolean }> {
  const { userId, amount, reason, key, holdMin = 30 } = opts;
  if (!Number.isInteger(amount) || amount < 0) throw new Error("invalid credit amount");
  const result = await withTransaction(async (session) => {
    await lockUserLedger(userId, session);
    const existing = await IdempotencyKey.findOne({ key, userId }).session(session ?? null).lean();
    if (existing) return { reservationId: String(existing.result.reservationId), reused: true };

    if ((await sumBalance(userId, session)) < amount) {
      throw new AppError(402, "INSUFFICIENT_CREDITS", "You don't have enough credits for this.");
    }
    const [entry] = await CreditLedger.create(
      [{ userId, type: "ai_consumption", amount: -amount, status: "reserved", reason, expiresAt: new Date(Date.now() + holdMin * 60_000) }],
      { session },
    );
    if (!entry) throw new Error("ledger write failed");
    const reservationId = String(entry._id);
    await IdempotencyKey.create([{ key, userId, result: { reservationId } }], { session });
    return { reservationId, reused: false };
  });
  await clearBalanceCache(userId);
  return result;
}

/** The AI step worked: make the reservation final. */
export async function settle(reservationId: string): Promise<void> {
  const row = await CreditLedger.findOneAndUpdate({ _id: reservationId, status: "reserved" }, { $set: { status: "posted", settledAt: new Date() } }).lean();
  if (row) await clearBalanceCache(String(row.userId));
  else logger.warn({ reservationId }, "settle found no open reservation");
}

/** The AI step failed for an eligible reason: the candidate gets the credits back. */
export async function reverse(reservationId: string, why: string): Promise<boolean> {
  const row = await CreditLedger.findOneAndUpdate(
    { _id: reservationId, status: "reserved" },
    { $set: { status: "reversed", reversedAt: new Date(), reversalReason: why } },
  ).lean();
  if (row) await clearBalanceCache(String(row.userId));
  return Boolean(row);
}

export async function reverseExpired(now = new Date()): Promise<number> {
  const rows = await CreditLedger.find({ status: "reserved", expiresAt: op({ $lt: now }) }).select("_id").limit(500).lean();
  let n = 0;
  for (const r of rows) if (await reverse(String(r._id), "timed_out")) n++;
  return n;
}

export async function grant(entry: { userId: string; type: LedgerType; amount: number; reason: string; sourceKey: string }): Promise<void> {
  if (entry.amount <= 0) return;
  await withTransaction((session) => postCredit(entry, session));
  await clearBalanceCache(entry.userId);
}

export type LedgerRow = { id: string; at: string; reason: string; amount: number; status: "reserved" | "posted" | "reversed" };

export async function listLedger(userId: string, page = 1, size = 20): Promise<{ rows: LedgerRow[]; hasMore: boolean }> {
  const rows = await CreditLedger.find({ userId }).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size + 1).lean();
  return {
    rows: rows.slice(0, size).map((r) => ({ id: String(r._id), at: r.createdAt.toISOString(), reason: r.reason, amount: r.amount, status: r.status })),
    hasMore: rows.length > size,
  };
}
