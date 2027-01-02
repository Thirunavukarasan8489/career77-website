import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

export interface WebhookEventDoc {
  _id: Id;
  provider: "cashfree";
  eventId: string;
  type: string;
  orderId?: string;
  createdAt: Date;
}

const schema = new Schema<WebhookEventDoc>(
  { provider: { type: String, required: true }, eventId: { type: String, required: true }, type: String, orderId: String },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "webhookEvents" },
);
schema.index({ provider: 1, eventId: 1 }, { unique: true });

export const WebhookEvent = defineModel<WebhookEventDoc>("WebhookEvent", schema);
