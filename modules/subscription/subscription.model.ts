import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";
import { wholeNumber } from "@/utils/whole-number";

/** A candidate has at most one subscription with one of these. */
export const CURRENT_STATUSES = ["active", "expiring", "grace"] as const;

/** A paid plan. Nobody on the Free plan has a row. Shared with the admin panel, whose worker ends the plans. */
export interface SubscriptionDoc {
  _id: Id;
  candidateId: Id;
  planId: Id;
  planKey: string;
  billingPeriod: "monthly" | "yearly";
  /** Copied at purchase, so a later change of the plan doesn't affect this candidate. */
  priceInPaise: number;
  creditsPerMonth: number;
  status: "active" | "expiring" | "grace" | "expired" | "refunded";
  paymentOrderId: Id;
  startedAt: Date;
  expiresAt: Date;
  graceEndsAt?: Date;
  nextCreditGrantAt?: Date;
  endedAt?: Date;
  createdAt: Date;
}

const schema = new Schema<SubscriptionDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    planId: { type: ObjectId, required: true },
    planKey: { type: String, required: true },
    billingPeriod: { type: String, enum: ["monthly", "yearly"], required: true },
    priceInPaise: { type: Number, min: 0, required: true, validate: wholeNumber },
    creditsPerMonth: { type: Number, min: 0, required: true, validate: wholeNumber },
    status: { type: String, enum: ["active", "expiring", "grace", "expired", "refunded"], required: true, default: "active" },
    paymentOrderId: { type: ObjectId, required: true },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    graceEndsAt: Date,
    nextCreditGrantAt: Date,
    endedAt: Date,
  },
  { timestamps: true, collection: "subscriptions" },
);
schema.index({ candidateId: 1 }, { unique: true, partialFilterExpression: { status: { $in: [...CURRENT_STATUSES] } }, name: "one_current_subscription_per_candidate" });
schema.index({ candidateId: 1, startedAt: -1 });
schema.index({ status: 1, expiresAt: 1 });
schema.index({ status: 1, nextCreditGrantAt: 1 });
schema.index({ planKey: 1, status: 1 });
schema.index({ startedAt: -1, _id: -1 });
schema.index({ endedAt: -1 }, { sparse: true });

export const Subscription = defineModel<SubscriptionDoc>("Subscription", schema);
