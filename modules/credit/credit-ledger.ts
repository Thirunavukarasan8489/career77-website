import "server-only";
import type { ClientSession } from "mongoose";
import { logger } from "@/config/logger";
import { op } from "@/config/database";
import type { Id } from "@/utils/define-model";
import { AppError } from "@/utils/errors";
import { CreditBalance } from "./credit-balance.model";
import { CreditBatch } from "./credit-batch.model";
import { CreditLedgerEntry, type CreditLedgerEntryDoc } from "./credit-ledger-entry.model";

// Every credit change of this app goes through this file, inside `withTransaction`. Each change writes one entry and the
// balance, and the batches when the balance changes. The rules are in the section "Credit rules" of the data contract.

type Owner = Id | string;
/** `jobId` is the ID of the interview, resume or resume version that the credits are for. */
type JobId = Id | string;

const reserveKey = (jobId: JobId) => `reserve_${String(jobId)}`;
const settleKey = (jobId: JobId) => `settle_${String(jobId)}`;
const reverseKey = (jobId: JobId) => `reverse_${String(jobId)}`;

async function isAlreadyDone(idempotencyKey: string, session: ClientSession): Promise<boolean> {
  return Boolean(await CreditLedgerEntry.exists({ idempotencyKey }).session(session));
}

async function addEntry(
  entry: Omit<CreditLedgerEntryDoc, "_id" | "createdAt" | "balanceAfter" | "heldAfter" | "candidateId"> & { candidateId: Owner },
  after: { balance: number; held: number },
  session: ClientSession,
): Promise<void> {
  await CreditLedgerEntry.create([{ ...entry, balanceAfter: after.balance, heldAfter: after.held }], { session });
}

/** Adds credits as a new batch. Returns false when the key was used before: then nothing changes. */
export async function giveCredits(
  gift: {
    candidateId: Owner;
    credits: number;
    source: "sign_up" | "subscription" | "credit_pack";
    sourceId?: string;
    description: string;
    idempotencyKey: string;
    paymentOrderId?: Id;
    /** Leave out when the credits never end. */
    expiresAt?: Date;
  },
  session: ClientSession,
): Promise<boolean> {
  const { candidateId, credits, source, sourceId, description, idempotencyKey, paymentOrderId, expiresAt } = gift;
  if (credits <= 0 || (await isAlreadyDone(idempotencyKey, session))) return false;

  const balance = await CreditBalance.findOneAndUpdate(
    { candidateId },
    { $inc: { balance: credits }, $setOnInsert: { held: 0 } },
    { upsert: true, returnDocument: "after", session },
  );
  await CreditBatch.create([{ candidateId, source, paymentOrderId, grantedCredits: credits, remainingCredits: credits, expiresAt }], { session });
  await addEntry({ candidateId, type: "granted", balanceChange: credits, heldChange: 0, description, sourceType: source, sourceId, idempotencyKey }, balance, session);
  return true;
}

/** Holds credits before AI work starts. Throws when the candidate has too few. */
export async function reserveCredits(
  { candidateId, credits, jobId, description }: { candidateId: Owner; credits: number; jobId: JobId; description: string },
  session: ClientSession,
): Promise<void> {
  if (!Number.isInteger(credits) || credits < 0) throw new Error("invalid credit amount");
  const idempotencyKey = reserveKey(jobId);
  if (await isAlreadyDone(idempotencyKey, session)) return;

  // The check is part of the update, so two requests at once can't both pass. Work that costs nothing needs no balance yet.
  const hasEnough = credits > 0 ? { $expr: op({ $gte: [{ $subtract: ["$balance", "$held"] }, credits] }) } : {};
  const balance = await CreditBalance.findOneAndUpdate({ candidateId, ...hasEnough }, { $inc: { held: credits } }, { upsert: credits === 0, returnDocument: "after", session });
  if (!balance) throw new AppError(402, "INSUFFICIENT_CREDITS", `You need ${credits} credits for this. You can get more on the Billing page.`);

  await addEntry({ candidateId, type: "reserved", balanceChange: 0, heldChange: credits, description, sourceType: "ai_job", sourceId: String(jobId), idempotencyKey }, balance, session);
}

/** The entry that holds the credits of a job, or null when they were used or returned already. */
async function findOpenReservation(jobId: JobId, session: ClientSession | null): Promise<CreditLedgerEntryDoc | null> {
  const rows = await CreditLedgerEntry.find({ idempotencyKey: op({ $in: [reserveKey(jobId), settleKey(jobId), reverseKey(jobId)] }) }).session(session).lean<CreditLedgerEntryDoc[]>();
  return rows.length === 1 && rows[0]?.type === "reserved" ? rows[0] : null;
}

export async function hasHeldCredits(jobId: JobId): Promise<boolean> {
  return Boolean(await findOpenReservation(jobId, null));
}

/** Takes credits from the batches that end first. */
async function takeFromBatches(candidateId: Id, credits: number, session: ClientSession): Promise<void> {
  const batches = await CreditBatch.find({ candidateId, remainingCredits: op({ $gt: 0 }) }).select("remainingCredits expiresAt").session(session).lean();
  const getEnd = (batch: { expiresAt?: Date | null }) => batch.expiresAt?.getTime() ?? Infinity;
  batches.sort((a, b) => (getEnd(a) < getEnd(b) ? -1 : 1));

  let left = credits;
  for (const { _id, remainingCredits } of batches) {
    if (left === 0) break;
    const taken = Math.min(left, remainingCredits);
    left -= taken;
    await CreditBatch.updateOne({ _id }, { $inc: { remainingCredits: -taken } }, { session });
  }
  // Stops the transaction, because balance and batches must always agree.
  if (left > 0) throw new Error("the credit batches hold less than the balance");
}

/** The work is done: takes what was used and frees the rest. Returns false when the credits were returned before. */
export async function settleCredits({ jobId, usedCredits }: { jobId: JobId; usedCredits: number }, session: ClientSession): Promise<boolean> {
  const reservation = await findOpenReservation(jobId, session);
  if (!reservation) {
    logger.warn({ jobId: String(jobId) }, "no held credits to settle");
    return false;
  }
  const { candidateId, heldChange, description, sourceId } = reservation;
  const used = Math.min(usedCredits, heldChange);
  const balance = await CreditBalance.findOneAndUpdate(
    { candidateId, held: op({ $gte: heldChange }), balance: op({ $gte: used }) },
    { $inc: { balance: -used, held: -heldChange } },
    { returnDocument: "after", session },
  );
  if (!balance) throw new Error("the balance is lower than the held credits");
  await takeFromBatches(candidateId, used, session);
  await addEntry({ candidateId, type: "settled", balanceChange: 0 - used, heldChange: 0 - heldChange, description, sourceType: "ai_job", sourceId, idempotencyKey: settleKey(jobId) }, balance, session);
  return true;
}

/** The work failed: everything that was held is free again. Returns false when the job was closed before. */
export async function returnCredits(jobId: JobId, session: ClientSession): Promise<boolean> {
  const reservation = await findOpenReservation(jobId, session);
  if (!reservation) return false;
  const { candidateId, heldChange, description, sourceId } = reservation;
  const balance = await CreditBalance.findOneAndUpdate({ candidateId, held: op({ $gte: heldChange }) }, { $inc: { held: -heldChange } }, { returnDocument: "after", session });
  if (!balance) throw new Error("the balance holds less than the reservation");
  await addEntry({ candidateId, type: "reversed", balanceChange: 0, heldChange: 0 - heldChange, description, sourceType: "ai_job", sourceId, idempotencyKey: reverseKey(jobId) }, balance, session);
  return true;
}

/** For an account that is deleted: nothing stays on hold. */
export async function returnAllCredits(candidateId: string, session: ClientSession): Promise<void> {
  const balance = await CreditBalance.findOne({ candidateId }).select("held").session(session).lean();
  if (!balance?.held) return;
  const reserved = await CreditLedgerEntry.find({ candidateId, type: "reserved" }).select("sourceId").session(session).lean();
  for (const { sourceId } of reserved) if (sourceId) await returnCredits(sourceId, session);
}
