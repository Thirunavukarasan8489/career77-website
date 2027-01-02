import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export type LedgerType = "plan_allocation" | "ai_consumption" | "refund" | "admin_adjustment" | "expiry" | "purchase";
export interface CreditLedgerDoc {
  _id: Id;
  candidateId: Id;
  type: LedgerType;
  amount: number;
  status: "reserved" | "posted" | "reversed";
  reason: string;
  /** Reservations left open past this time are returned by the maintenance job. */
  expiresAt?: Date;
  settledAt?: Date;
  reversedAt?: Date;
  reversalReason?: string;
  /** Unique per grant, so a repeated webhook or job cannot add credits twice. */
  sourceKey?: string;
  createdAt: Date;
}

const schema = new Schema<CreditLedgerDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    type: { type: String, enum: ["plan_allocation", "ai_consumption", "refund", "admin_adjustment", "expiry", "purchase"], required: true },
    amount: { type: Number, required: true, validate: { validator: Number.isInteger, message: "Credits are whole numbers" } },
    status: { type: String, enum: ["reserved", "posted", "reversed"], required: true },
    reason: { type: String, required: true, maxlength: 160 },
    expiresAt: Date,
    settledAt: Date,
    reversedAt: Date,
    reversalReason: String,
    sourceKey: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "creditLedger" },
);
schema.index({ candidateId: 1, createdAt: -1 });
schema.index({ status: 1, expiresAt: 1 });
schema.index({ sourceKey: 1 }, { unique: true, partialFilterExpression: { sourceKey: { $type: "string" } } });

export const CreditLedger = defineModel<CreditLedgerDoc>("CreditLedger", schema);
