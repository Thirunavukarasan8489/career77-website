import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

/** Made in the admin panel. This app only reads it. */
export interface SubscriptionPlanDoc {
  _id: Id;
  /** Never changes. Only `free` always exists. */
  key: string;
  name: string;
  status: "draft" | "active" | "archived";
  /** Empty when the plan isn't sold for that period. */
  monthlyPriceInPaise?: number;
  yearlyPriceInPaise?: number;
  creditsOnSignUp: number;
  creditsPerMonth: number;
  features: string[];
  sortOrder: number;
}

const schema = new Schema<SubscriptionPlanDoc>(
  {
    key: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    status: { type: String, enum: ["draft", "active", "archived"], required: true, default: "draft" },
    monthlyPriceInPaise: { type: Number, min: 0, validate: wholeNumber },
    yearlyPriceInPaise: { type: Number, min: 0, validate: wholeNumber },
    creditsOnSignUp: { type: Number, min: 0, required: true, default: 0, validate: wholeNumber },
    creditsPerMonth: { type: Number, min: 0, required: true, default: 0, validate: wholeNumber },
    features: { type: [String], default: [] },
    sortOrder: { type: Number, required: true, default: 0 },
  },
  { timestamps: true, collection: "subscriptionPlans" },
);
schema.index({ key: 1 }, { unique: true });
schema.index({ status: 1, sortOrder: 1 });

export const SubscriptionPlan = defineModel<SubscriptionPlanDoc>("SubscriptionPlan", schema);
