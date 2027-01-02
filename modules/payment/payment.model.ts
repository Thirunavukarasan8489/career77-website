import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface PaymentDoc {
  _id: Id;
  candidateId: Id;
  orderId: string;
  planCode: string;
  planName: string;
  kind: "plan" | "topup";
  /** Copied from the plan when the order is made, so a later price change cannot alter a paid order. */
  amountPaise: number;
  credits: number;
  status: "created" | "pending" | "paid" | "failed";
  gatewayPaymentId?: string;
  paymentSessionId?: string;
  paidAt?: Date;
  invoiceKey?: string;
  invoiceNumber?: string;
  createdAt: Date;
}

const schema = new Schema<PaymentDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    orderId: { type: String, required: true },
    planCode: { type: String, required: true },
    planName: { type: String, required: true },
    kind: { type: String, enum: ["plan", "topup"], required: true },
    amountPaise: { type: Number, required: true },
    credits: { type: Number, required: true },
    status: { type: String, enum: ["created", "pending", "paid", "failed"], default: "created" },
    gatewayPaymentId: String,
    paymentSessionId: String,
    paidAt: Date,
    invoiceKey: String,
    invoiceNumber: String,
  },
  { timestamps: true, collection: "payments" },
);
schema.index({ orderId: 1 }, { unique: true });
schema.index({ candidateId: 1, createdAt: -1 });
schema.index({ status: 1, createdAt: 1 });

export const Payment = defineModel<PaymentDoc>("Payment", schema);
