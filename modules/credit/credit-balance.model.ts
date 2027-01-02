import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

/** A quick copy of the ledger total. A candidate can use `balance` minus `held`. Shared with the admin panel. */
export interface CreditBalanceDoc {
  _id: Id;
  candidateId: Id;
  balance: number;
  held: number;
}

const schema = new Schema<CreditBalanceDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    balance: { type: Number, min: 0, required: true, default: 0, validate: wholeNumber },
    held: { type: Number, min: 0, required: true, default: 0, validate: wholeNumber },
  },
  { timestamps: true, collection: "creditBalances" },
);
schema.index({ candidateId: 1 }, { unique: true });
schema.index({ balance: -1, candidateId: 1 });
schema.index({ held: 1 }, { partialFilterExpression: { held: { $gt: 0 } }, name: "balances_with_held_credits" });

export const CreditBalance = defineModel<CreditBalanceDoc>("CreditBalance", schema);
