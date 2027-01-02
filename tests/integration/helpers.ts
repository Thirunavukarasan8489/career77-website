import mongoose from "mongoose";
import { afterAll, beforeAll, expect } from "vitest";
import { withTransaction } from "@/config/database";
import { createIndexes } from "@/config/database-indexes";
import { Candidate, type CandidateDoc } from "@/modules/candidate/candidate.model";
import { CreditBalance } from "@/modules/credit/credit-balance.model";
import { CreditBatch } from "@/modules/credit/credit-batch.model";
import { CreditLedgerEntry } from "@/modules/credit/credit-ledger-entry.model";
import { giveCredits } from "@/modules/credit/credit-ledger";
import { getCreditBalance } from "@/modules/credit/credit.controller";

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
export async function makeCandidate(over: Partial<CandidateDoc> = {}): Promise<{ id: string; candidate: CandidateDoc }> {
  const doc = await Candidate.create({ name: "Test Person", email: `p${n++}@example.com`, isEmailVerified: true, accountType: "professional", targetRoleName: "Frontend Developer", level: "mid", onboardedAt: new Date(), ...over });
  return { id: String(doc._id), candidate: doc.toObject<CandidateDoc>() };
}
export const status = (p: Promise<unknown>) => p.then(() => 200, (e: { status?: number }) => e.status ?? e);
export const code = (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code ?? e);

let gift = 0;
export async function giveTestCredits(candidateId: string, credits: number, expiresAt?: Date): Promise<void> {
  await withTransaction((session) => giveCredits({ candidateId, credits, source: "credit_pack", description: "Test credits", idempotencyKey: `test_${gift++}`, expiresAt }, session));
}
export const findAvailable = async (candidateId: string) => (await getCreditBalance(candidateId)).available;

/** For every candidate the balance, the entries and the batches must say the same. Read at one moment, also while jobs run. */
export async function expectEqualCredits(): Promise<void> {
  const [balances, entries, batches] = await withTransaction(async (session) => [
    await CreditBalance.find().session(session).lean(),
    await CreditLedgerEntry.find().sort({ createdAt: 1, _id: 1 }).session(session).lean(),
    await CreditBatch.find().session(session).lean(),
  ] as const);
  const sum = <T>(rows: T[], read: (row: T) => number) => rows.reduce((total, row) => total + read(row), 0);
  for (const { candidateId, balance, held } of balances) {
    const isMine = (row: { candidateId: unknown }) => String(row.candidateId) === String(candidateId);
    const mine = entries.filter(isMine);
    expect({ entries: sum(mine, (e) => e.balanceChange), held: sum(mine, (e) => e.heldChange), batches: sum(batches.filter(isMine), (b) => b.remainingCredits) }).toEqual({ entries: balance, held, batches: balance });
    expect(balance - held).toBeGreaterThanOrEqual(0);
  }
  expect(new Set(entries.map((e) => String(e.candidateId))).size).toBe(balances.length);
}
