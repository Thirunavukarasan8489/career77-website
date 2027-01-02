import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface SubscriptionDoc {
  _id: Id;
  candidateId: Id;
  planCode: string;
  status: "active" | "cancelled";
  periodStart: Date;
  periodEnd: Date;
  /** The paid plan stops at periodEnd instead of asking for renewal. */
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
}

const schema = new Schema<SubscriptionDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    planCode: { type: String, required: true },
    status: { type: String, enum: ["active", "cancelled"], default: "active" },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    cancelAtPeriodEnd: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "subscriptions" },
);
schema.index({ candidateId: 1 }, { unique: true });
schema.index({ status: 1, periodEnd: 1 });

export const Subscription = defineModel<SubscriptionDoc>("Subscription", schema);
