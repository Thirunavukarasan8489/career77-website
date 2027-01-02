import "server-only";
import type { ClientSession } from "mongoose";
import mongoose from "mongoose";
import { CreditLedger, type LedgerType } from "./credit-ledger.model";
import { Candidate } from "@/modules/candidate/candidate.model";

/** The balance is always the sum of the ledger. Open reservations already count as spent. */
export async function sumBalance(candidateId: string, session?: ClientSession): Promise<number> {
  const [row] = await CreditLedger.aggregate<{ total: number }>([
    { $match: { candidateId: new mongoose.Types.ObjectId(candidateId), status: { $in: ["posted", "reserved"] } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]).session(session ?? null);
  return row?.total ?? 0;
}

/**
 * Writing to the candidate document first makes two transactions for the same candidate conflict, so MongoDB retries the second
 * one after the first commits. Inserts alone do not conflict, and both could then spend the same balance.
 */
export async function lockCandidateLedger(candidateId: string, session?: ClientSession): Promise<void> {
  const res = await Candidate.updateOne({ _id: candidateId }, { $inc: { creditSeq: 1 } }, { session });
  if (res.matchedCount !== 1) throw new Error("ledger owner not found");
}

/** Adds credits once per sourceKey. Must run inside the caller's transaction when there is one. */
export async function postCredit(
  entry: { candidateId: string; type: LedgerType; amount: number; reason: string; sourceKey: string },
  session?: ClientSession,
): Promise<boolean> {
  await lockCandidateLedger(entry.candidateId, session);
  const exists = await CreditLedger.exists({ sourceKey: entry.sourceKey }).session(session ?? null);
  if (exists) return false;
  await CreditLedger.create([{ ...entry, status: "posted" }], { session });
  return true;
}
