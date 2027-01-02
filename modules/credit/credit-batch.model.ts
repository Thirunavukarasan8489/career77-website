import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

/** Credits that were given together and end together. Shared with the admin panel. */
export interface CreditBatchDoc {
  _id: Id;
  candidateId: Id;
  source: "sign_up" | "subscription" | "credit_pack" | "goodwill" | "promotion" | "correction";
  /** A refund finds the credits of a payment by this. */
  paymentOrderId?: Id;
  grantedCredits: number;
  remainingCredits: number;
  /** Empty when the credits never end. */
  expiresAt?: Date;
  createdAt: Date;
}

const schema = new Schema<CreditBatchDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    source: { type: String, enum: ["sign_up", "subscription", "credit_pack", "goodwill", "promotion", "correction"], required: true },
    paymentOrderId: ObjectId,
    grantedCredits: { type: Number, min: 1, required: true, validate: wholeNumber },
    remainingCredits: { type: Number, min: 0, required: true, validate: wholeNumber },
    expiresAt: Date,
  },
  { timestamps: true, collection: "creditBatches" },
);
schema.index({ candidateId: 1, expiresAt: 1 });
schema.index({ expiresAt: 1 }, { partialFilterExpression: { remainingCredits: { $gt: 0 } }, name: "batches_with_credits" });
schema.index({ paymentOrderId: 1 }, { sparse: true });

export const CreditBatch = defineModel<CreditBatchDoc>("CreditBatch", schema);
