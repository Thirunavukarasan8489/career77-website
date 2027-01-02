import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

/** Says that a person had the free credits. Only this app uses it. The email can't be read from the ID. */
export interface SignUpCreditDoc {
  _id: string;
  /** Removed together with the account. */
  candidateId?: Id;
  /** Set when the account is deleted. MongoDB then removes the row. */
  deleteAt?: Date;
  createdAt: Date;
}

const schema = new Schema<SignUpCreditDoc>(
  { _id: { type: String, required: true }, candidateId: ObjectId, deleteAt: Date },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "signUpCredits" },
);
schema.index({ candidateId: 1 }, { sparse: true });
schema.index({ deleteAt: 1 }, { expireAfterSeconds: 0 });

export const SignUpCredit = defineModel<SignUpCreditDoc>("SignUpCredit", schema);
