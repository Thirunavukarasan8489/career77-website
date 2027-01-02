import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

import type { RoundKey } from "@/modules/interview/interview.model";

export interface ReportItem {
  n: number;
  round: RoundKey;
  title: string;
  question: string;
  answer: string;
  score: number;
  worked: string;
  strengthen: string;
  sample: string;
  missing: string[];
}
export interface ReportDoc {
  _id: Id;
  candidateId: Id;
  interviewId: Id;
  role: string;
  mode: "text" | "voice";
  type: "full" | "hr";
  durationMin: number;
  overall: number;
  headline: string;
  rounds: { key: RoundKey; score: number }[];
  items: ReportItem[];
  metrics: { wpm: number | null; words: number; fillers: number; topFiller: string | null; topFillerCount: number };
  skills: { name: string; score: number }[];
  source: "ai" | "sample";
  addedToRoadmapAt?: Date;
  createdAt: Date;
}

const schema = new Schema<ReportDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    interviewId: { type: ObjectId, required: true },
    role: String,
    mode: String,
    type: String,
    durationMin: Number,
    overall: { type: Number, min: 0, max: 10 },
    headline: String,
    rounds: [{ _id: false, key: String, score: Number }],
    items: [{ _id: false, n: Number, round: String, title: String, question: String, answer: String, score: Number, worked: String, strengthen: String, sample: String, missing: [String] }],
    metrics: { _id: false, wpm: Number, words: Number, fillers: Number, topFiller: String, topFillerCount: Number },
    skills: [{ _id: false, name: String, score: Number }],
    source: { type: String, enum: ["ai", "sample"], default: "ai" },
    addedToRoadmapAt: Date,
  },
  { timestamps: true, collection: "reports" },
);
schema.index({ candidateId: 1, createdAt: -1 });
schema.index({ interviewId: 1 }, { unique: true });

export const Report = defineModel<ReportDoc>("Report", schema);
