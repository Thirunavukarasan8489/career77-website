import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export type ConsentKind = "ai_processing" | "voice_recording";
export interface ConsentDoc {
  _id: Id;
  userId: Id;
  kind: ConsentKind;
  granted: boolean;
  source: "signup" | "onboarding" | "settings";
  createdAt: Date;
}

const schema = new Schema<ConsentDoc>(
  {
    userId: { type: ObjectId, required: true },
    kind: { type: String, enum: ["ai_processing", "voice_recording"], required: true },
    granted: { type: Boolean, required: true },
    source: { type: String, enum: ["signup", "onboarding", "settings"], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "consents" },
);
schema.index({ userId: 1, kind: 1, createdAt: -1 });

/** Append-only history. The newest entry for a kind is the current choice. */
export const Consent = defineModel<ConsentDoc>("Consent", schema);
