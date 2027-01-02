import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface IdempotencyKeyDoc {
  _id: Id;
  key: string;
  candidateId: Id;
  /** What the first request with this key created. */
  recordId: string;
  createdAt: Date;
}

const schema = new Schema<IdempotencyKeyDoc>(
  { key: { type: String, required: true, maxlength: 120 }, candidateId: { type: ObjectId, required: true }, recordId: { type: String, required: true } },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "idempotencyKeys" },
);
schema.index({ key: 1, candidateId: 1 }, { unique: true });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 48 * 60 * 60 });

export const IdempotencyKey = defineModel<IdempotencyKeyDoc>("IdempotencyKey", schema);
