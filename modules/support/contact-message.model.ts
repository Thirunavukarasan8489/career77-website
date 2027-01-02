import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

export interface ContactMessageDoc {
  _id: Id;
  topic: string;
  name: string;
  email: string;
  message: string;
  createdAt: Date;
}

const schema = new Schema<ContactMessageDoc>(
  { topic: String, name: String, email: String, message: { type: String, maxlength: 4000 } },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "contactMessages" },
);
schema.index({ createdAt: -1 });

export const ContactMessage = defineModel<ContactMessageDoc>("ContactMessage", schema);
