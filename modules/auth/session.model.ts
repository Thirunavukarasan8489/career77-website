import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface SessionDoc {
  _id: Id;
  candidateId: Id;
  /** SHA-256 of the current refresh token. The token itself is never stored. */
  tokenHash: string;
  previousHash?: string;
  rotatedAt?: Date;
  device: string;
  /** Set at sign-in and never moved, so a session ends on this day even when it is used all the time. */
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: string;
  createdAt: Date;
}

const schema = new Schema<SessionDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    tokenHash: { type: String, required: true },
    previousHash: String,
    rotatedAt: Date,
    device: { type: String, maxlength: 120, default: "Unknown device" },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    revokedReason: String,
  },
  { timestamps: true, collection: "sessions" },
);
schema.index({ candidateId: 1, revokedAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** One document is one token family: every rotation updates it, and revoking it ends them all. */
export const Session = defineModel<SessionDoc>("Session", schema);
