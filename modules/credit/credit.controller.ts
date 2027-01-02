import "server-only";
import { op } from "@/config/database";
import { CreditBalance } from "./credit-balance.model";
import { CreditBatch } from "./credit-batch.model";
import { CreditLedgerEntry, type CreditEntryType } from "./credit-ledger-entry.model";

/** `available` can be used now. `held` is kept for work that is running. */
export async function getCreditBalance(candidateId: string): Promise<{ available: number; held: number }> {
  const row = await CreditBalance.findOne({ candidateId }).select("balance held").lean();
  return row ? { available: row.balance - row.held, held: row.held } : { available: 0, held: 0 };
}

/** The next credits that end, so that nobody loses them by surprise. */
export async function findNextEndingCredits(candidateId: string): Promise<{ credits: number; at: string } | null> {
  const batch = await CreditBatch.findOne({ candidateId, remainingCredits: op({ $gt: 0 }), expiresAt: op({ $gt: new Date() }) }).sort({ expiresAt: 1 }).lean();
  return batch?.expiresAt ? { credits: batch.remainingCredits, at: batch.expiresAt.toISOString() } : null;
}

export type CreditEntryRow = { id: string; at: string; type: CreditEntryType; description: string; credits: number };

/** The history for the candidate. Held credits are left out, because they are shown with the balance. */
export async function listCreditEntries(candidateId: string, limit = 15): Promise<CreditEntryRow[]> {
  const rows = await CreditLedgerEntry.find({ candidateId, type: op({ $ne: "reserved" }) }).sort({ createdAt: -1, _id: -1 }).limit(limit).lean();
  return rows.map((r) => ({ id: String(r._id), at: r.createdAt.toISOString(), type: r.type, description: r.description, credits: r.balanceChange }));
}
