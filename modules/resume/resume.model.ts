import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export type ResumeStatus = "awaiting_upload" | "processing" | "ready" | "failed";
export interface ResumeDoc {
  _id: Id;
  candidateId: Id;
  fileName: string;
  contentType: string;
  size: number;
  storageKey: string;
  status: ResumeStatus;
  failure?: string;
  reservationId?: string;
  createdAt: Date;
}

const schema = new Schema<ResumeDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    fileName: { type: String, required: true, maxlength: 160 },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    storageKey: { type: String, required: true },
    status: { type: String, enum: ["awaiting_upload", "processing", "ready", "failed"], default: "awaiting_upload" },
    failure: String,
    reservationId: String,
  },
  { timestamps: true, collection: "resumes" },
);
schema.index({ candidateId: 1, createdAt: -1 });

export const Resume = defineModel<ResumeDoc>("Resume", schema);
