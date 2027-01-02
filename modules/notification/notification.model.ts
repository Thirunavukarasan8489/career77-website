import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface NotificationDoc {
  _id: Id;
  candidateId: Id;
  text: string;
  href?: string;
  readAt?: Date;
  createdAt: Date;
}

const schema = new Schema<NotificationDoc>(
  { candidateId: { type: ObjectId, required: true }, text: { type: String, required: true, maxlength: 200 }, href: String, readAt: Date },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "notifications" },
);
schema.index({ candidateId: 1, createdAt: -1 });

export const Notification = defineModel<NotificationDoc>("Notification", schema);
