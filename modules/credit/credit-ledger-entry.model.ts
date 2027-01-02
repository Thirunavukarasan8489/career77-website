import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

export type CreditEntryType = "granted" | "reserved" | "settled" | "reversed" | "adjusted" | "expired";

/** One row per credit movement. Rows are only added, never changed. Shared with the admin panel. */
export interface CreditLedgerEntryDoc {
  _id: Id;
  candidateId: Id;
  type: CreditEntryType;
  balanceChange: number;
  heldChange: number;
  balanceAfter: number;
  heldAfter: number;
  description: string;
  sourceType: "sign_up" | "subscription" | "credit_pack" | "ai_job" | "refund" | "admin" | "expiry";
  sourceId?: string;
  /** Makes a change happen once, however often it is tried. */
  idempotencyKey: string;
  createdAt: Date;
}

const schema = new Schema<CreditLedgerEntryDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    type: { type: String, enum: ["granted", "reserved", "settled", "reversed", "adjusted", "expired"], required: true },
    balanceChange: { type: Number, required: true, validate: wholeNumber },
    heldChange: { type: Number, required: true, validate: wholeNumber },
    balanceAfter: { type: Number, min: 0, required: true, validate: wholeNumber },
    heldAfter: { type: Number, min: 0, required: true, validate: wholeNumber },
    description: { type: String, required: true, maxlength: 160 },
    sourceType: { type: String, enum: ["sign_up", "subscription", "credit_pack", "ai_job", "refund", "admin", "expiry"], required: true },
    sourceId: String,
    idempotencyKey: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "creditLedgerEntries" },
);
schema.index({ idempotencyKey: 1 }, { unique: true });
schema.index({ candidateId: 1, createdAt: -1, _id: -1 });
schema.index({ type: 1, createdAt: -1, _id: -1 });
schema.index({ createdAt: -1, _id: -1 });

export const CreditLedgerEntry = defineModel<CreditLedgerEntryDoc>("CreditLedgerEntry", schema);
