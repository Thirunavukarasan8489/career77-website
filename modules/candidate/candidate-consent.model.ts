import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export type ConsentType = "ai_processing" | "voice_recording" | "marketing_emails";
export interface CandidateConsentDoc {
  _id: Id;
  candidateId: Id;
  type: ConsentType;
  isGranted: boolean;
  /** The version of the privacy policy that the candidate saw. */
  policyVersion: string;
  source: "sign_up" | "settings" | "policy_change";
  createdAt: Date;
}

const schema = new Schema<CandidateConsentDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    type: { type: String, enum: ["ai_processing", "voice_recording", "marketing_emails"], required: true },
    isGranted: { type: Boolean, required: true },
    policyVersion: { type: String, required: true },
    source: { type: String, enum: ["sign_up", "settings", "policy_change"], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "candidateConsents" },
);
schema.index({ candidateId: 1, type: 1, createdAt: -1 });

/** Rows are only added. The newest row of a type is the current answer. */
export const CandidateConsent = defineModel<CandidateConsentDoc>("CandidateConsent", schema);
