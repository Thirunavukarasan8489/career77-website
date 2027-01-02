import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

/** Made in the admin panel. This app only reads it. */
export interface CreditCostDoc {
  _id: Id;
  actionKey: string;
  credits: number;
  /** A draft is a proposal. The tool stays closed until the cost is active. */
  status: "draft" | "active";
}

const schema = new Schema<CreditCostDoc>(
  {
    actionKey: { type: String, required: true },
    credits: { type: Number, min: 0, required: true, validate: wholeNumber },
    status: { type: String, enum: ["draft", "active"], required: true, default: "draft" },
  },
  { timestamps: true, collection: "creditCosts" },
);
schema.index({ actionKey: 1 }, { unique: true });

export const CreditCost = defineModel<CreditCostDoc>("CreditCost", schema);
