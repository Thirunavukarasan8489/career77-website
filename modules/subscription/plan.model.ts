import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

/** Owned by the admin API. This app only reads it. */
export interface PlanDoc {
  _id: Id;
  code: string;
  kind: "plan" | "topup";
  name: string;
  pricePaise: number | null;
  monthlyCredits: number | null;
  features: string[];
  voice: boolean;
  order: number;
  active: boolean;
}

const schema = new Schema<PlanDoc>(
  {
    code: { type: String, required: true },
    kind: { type: String, enum: ["plan", "topup"], default: "plan" },
    name: { type: String, required: true },
    pricePaise: { type: Number, default: null },
    monthlyCredits: { type: Number, default: null },
    features: [String],
    voice: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { collection: "plans" },
);
schema.index({ code: 1 }, { unique: true });

export const Plan = defineModel<PlanDoc>("Plan", schema);
