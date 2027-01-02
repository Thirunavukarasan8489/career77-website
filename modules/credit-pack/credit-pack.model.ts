import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

/** Credits that candidates buy once, beside their plan. Made in the admin panel. This app only reads it. */
export interface CreditPackDoc {
  _id: Id;
  code: string;
  name: string;
  description: string;
  badge: "none" | "most_popular" | "best_value" | "new";
  status: "draft" | "active" | "archived";
  credits: number;
  bonusCredits: number;
  priceInPaise: number;
  isTaxIncluded: boolean;
  validityMonths?: number;
  planKeys: string[];
  purchaseLimitPerMonth?: number;
  availableFrom?: Date;
  availableUntil?: Date;
  isListed: boolean;
}

const schema = new Schema<CreditPackDoc>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    badge: { type: String, enum: ["none", "most_popular", "best_value", "new"], required: true, default: "none" },
    status: { type: String, enum: ["draft", "active", "archived"], required: true, default: "draft" },
    credits: { type: Number, min: 1, required: true, validate: wholeNumber },
    bonusCredits: { type: Number, min: 0, required: true, default: 0, validate: wholeNumber },
    priceInPaise: { type: Number, min: 100, required: true, validate: wholeNumber },
    isTaxIncluded: { type: Boolean, required: true, default: true },
    validityMonths: { type: Number, min: 1 },
    planKeys: { type: [String], default: [] },
    purchaseLimitPerMonth: { type: Number, min: 1 },
    availableFrom: Date,
    availableUntil: Date,
    isListed: { type: Boolean, required: true, default: true },
  },
  { timestamps: true, collection: "creditPacks" },
);
schema.index({ code: 1 }, { unique: true });
schema.index({ status: 1, credits: 1 });

export const CreditPack = defineModel<CreditPackDoc>("CreditPack", schema);
