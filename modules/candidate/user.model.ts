import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

export interface UserDoc {
  _id: Id;
  email?: string;
  phone?: string;
  name: string;
  targetRole?: string;
  level?: "fresher" | "mid" | "senior";
  onboardedAt?: Date;
  /** Raised to invalidate every access token at once. */
  tokenVersion: number;
  /** Touched inside every ledger write, so two writes for one user cannot run side by side. */
  creditSeq: number;
  deletedAt?: Date;
  createdAt: Date;
}

const schema = new Schema<UserDoc>(
  {
    email: { type: String, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, maxlength: 16 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    targetRole: { type: String, maxlength: 60 },
    level: { type: String, enum: ["fresher", "mid", "senior"] },
    onboardedAt: Date,
    tokenVersion: { type: Number, default: 0 },
    creditSeq: { type: Number, default: 0 },
    deletedAt: Date,
  },
  { timestamps: true, collection: "users" },
);
schema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
schema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });

export const User = defineModel<UserDoc>("User", schema);
