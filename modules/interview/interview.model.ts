import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export type RoundKey = "introduction" | "resume" | "technical" | "problem" | "behavioural" | "final";
export interface Turn {
  id: string;
  round: RoundKey;
  followUp: boolean;
  question: string;
  answer?: string;
  askedAt: Date;
  answeredAt?: Date;
  spoken?: boolean;
}
export type InterviewStatus = "live" | "processing" | "complete" | "failed" | "cancelled";
export interface InterviewDoc {
  _id: Id;
  candidateId: Id;
  role: string;
  level: "fresher" | "mid" | "senior";
  mode: "text" | "voice";
  type: "full" | "hr";
  rounds: RoundKey[];
  durationMin: number;
  status: InterviewStatus;
  resumeVersionId?: Id;
  recording: boolean;
  startedAt: Date;
  pausedAt?: Date | null;
  pausedMs: number;
  endedAt?: Date;
  turns: Turn[];
  /** The prices at the start. A later change in the admin panel doesn't touch this interview. */
  creditsPerRound: number;
  creditsForReport: number;
  reportId?: Id;
  createdAt: Date;
}

const schema = new Schema<InterviewDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    role: { type: String, required: true },
    level: { type: String, required: true },
    mode: { type: String, enum: ["text", "voice"], required: true },
    type: { type: String, enum: ["full", "hr"], required: true },
    rounds: { type: [String], required: true },
    durationMin: { type: Number, required: true },
    status: { type: String, enum: ["live", "processing", "complete", "failed", "cancelled"], default: "live" },
    resumeVersionId: ObjectId,
    recording: { type: Boolean, default: false },
    startedAt: { type: Date, required: true },
    pausedAt: { type: Date, default: null },
    pausedMs: { type: Number, default: 0 },
    endedAt: Date,
    turns: [{ _id: false, id: String, round: String, followUp: Boolean, question: String, answer: String, askedAt: Date, answeredAt: Date, spoken: Boolean }],
    creditsPerRound: { type: Number, required: true },
    creditsForReport: { type: Number, required: true },
    reportId: ObjectId,
  },
  { timestamps: true, collection: "interviews" },
);
schema.index({ candidateId: 1, createdAt: -1 });
schema.index({ status: 1, startedAt: 1 });

export const Interview = defineModel<InterviewDoc>("Interview", schema);
