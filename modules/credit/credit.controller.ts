import "server-only";
import { withTransaction, op } from "@/config/database";
import { CreditLedger, type LedgerType } from "./credit-ledger.model";
import { IdempotencyKey } from "./idempotency-key.model";
import { kv } from "@/config/redis";
import { AppError } from "@/utils/errors";
import { logger } from "@/config/logger";
import { lockCandidateLedger, postCredit, sumBalance } from "./credit-ledger";

const cacheKey = (candidateId: string) => `credits:${candidateId}`;
export const clearBalanceCache = (candidateId: string) => kv().del(cacheKey(candidateId));

/** A read-only shortcut for display. reserve() always recounts the ledger. */
export async function getBalance(candidateId: string): Promise<number> {
  const cached = await kv().get(cacheKey(candidateId));
  if (cached !== null) return Number(cached);
  const total = await sumBalance(candidateId);
  await kv().set(cacheKey(candidateId), String(total), 30);
  return total;
}

/** Holds credits before an AI step. The same key returns the same reservation, so a retry never charges twice. */
export async function reserve(opts: { candidateId: string; amount: number; reason: string; key: string; holdMin?: number }): Promise<{ reservationId: string; reused: boolean }> {
  const { candidateId, amount, reason, key, holdMin = 30 } = opts;
  if (!Number.isInteger(amount) || amount < 0) throw new Error("invalid credit amount");
  const result = await withTransaction(async (session) => {
    await lockCandidateLedger(candidateId, session);
    const existing = await IdempotencyKey.findOne({ key, candidateId }).session(session ?? null).lean();
    if (existing) return { reservationId: String(existing.result.reservationId), reused: true };

    if ((await sumBalance(candidateId, session)) < amount) {
      throw new AppError(402, "INSUFFICIENT_CREDITS", "You don't have enough credits for this.");
    }
    const [entry] = await CreditLedger.create(
      [{ candidateId, type: "ai_consumption", amount: -amount, status: "reserved", reason, expiresAt: new Date(Date.now() + holdMin * 60_000) }],
      { session },
    );
    if (!entry) throw new Error("ledger write failed");
    const reservationId = String(entry._id);
    await IdempotencyKey.create([{ key, candidateId, result: { reservationId } }], { session });
    return { reservationId, reused: false };
  });
  await clearBalanceCache(candidateId);
  return result;
}

/** The AI step worked: make the reservation final. */
export async function settle(reservationId: string): Promise<void> {
  const row = await CreditLedger.findOneAndUpdate({ _id: reservationId, status: "reserved" }, { $set: { status: "posted", settledAt: new Date() } }).lean();
  if (row) await clearBalanceCache(String(row.candidateId));
  else logger.warn({ reservationId }, "settle found no open reservation");
}

/** The AI step failed for an eligible reason: the candidate gets the credits back. */
export async function reverse(reservationId: string, why: string): Promise<boolean> {
  const row = await CreditLedger.findOneAndUpdate(
    { _id: reservationId, status: "reserved" },
    { $set: { status: "reversed", reversedAt: new Date(), reversalReason: why } },
  ).lean();
  if (row) await clearBalanceCache(String(row.candidateId));
  return Boolean(row);
}

export async function reverseExpired(now = new Date()): Promise<number> {
  const rows = await CreditLedger.find({ status: "reserved", expiresAt: op({ $lt: now }) }).select("_id").limit(500).lean();
  let n = 0;
  for (const r of rows) if (await reverse(String(r._id), "timed_out")) n++;
  return n;
}

export async function grant(entry: { candidateId: string; type: LedgerType; amount: number; reason: string; sourceKey: string }): Promise<void> {
  if (entry.amount <= 0) return;
  await withTransaction((session) => postCredit(entry, session));
  await clearBalanceCache(entry.candidateId);
}

export type LedgerRow = { id: string; at: string; reason: string; amount: number; status: "reserved" | "posted" | "reversed" };

export async function listLedger(candidateId: string, page = 1, size = 20): Promise<{ rows: LedgerRow[]; hasMore: boolean }> {
  const rows = await CreditLedger.find({ candidateId }).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size + 1).lean();
  return {
    rows: rows.slice(0, size).map((r) => ({ id: String(r._id), at: r.createdAt.toISOString(), reason: r.reason, amount: r.amount, status: r.status })),
    hasMore: rows.length > size,
  };
}
