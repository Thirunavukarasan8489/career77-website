import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

/** Owned by the admin API. This app only reads it. */
export interface CreditCostDoc {
  _id: Id;
  key: string;
  label: string;
  credits: number | null;
  plans: string[];
  order: number;
}

const schema = new Schema<CreditCostDoc>(
  { key: { type: String, required: true }, label: String, credits: { type: Number, default: null }, plans: [String], order: { type: Number, default: 0 } },
  { collection: "creditCosts" },
);
schema.index({ key: 1 }, { unique: true });

export const CreditCost = defineModel<CreditCostDoc>("CreditCost", schema);
