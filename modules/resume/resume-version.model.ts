import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export const SECTION_KEYS = ["summary", "experience", "projects", "skills", "education"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export interface ResumeContent {
  name: string;
  location: string;
  email: string;
  phone: string;
  summary: string;
  experience: { title: string; org: string; dates: string; bullets: string[] }[];
  projects: { name: string; detail: string }[];
  skills: string[];
  education: string[];
}

export interface Suggestion {
  id: string;
  section: SectionKey;
  original: string;
  proposed: string;
  reason: string;
  status: "open" | "accepted" | "edited" | "rejected";
}

export interface MissingInfo {
  id: string;
  section: SectionKey;
  question: string;
  hint: string;
  status: "open" | "answered";
}

export interface ResumeVersionDoc {
  _id: Id;
  candidateId: Id;
  resumeId: Id;
  number: number;
  label: string;
  targetRole?: string;
  status: "processing" | "ready" | "failed";
  failure?: string;
  /** The ID under which the credits are held: the upload, or this version when it was made for a role. */
  creditJobId?: Id;
  content: ResumeContent;
  /** Details the candidate typed in themselves. They count as facts for the AI guard. */
  facts: string[];
  suggestions: Suggestion[];
  missing: MissingInfo[];
  score: number;
  /** "sample" when the built-in rules made the suggestions because no AI key is set (development only). */
  source: "ai" | "sample";
  pdf?: { status: "processing" | "ready" | "failed"; key?: string; failure?: string };
  createdAt: Date;
}

const schema = new Schema<ResumeVersionDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    resumeId: { type: ObjectId, required: true },
    number: { type: Number, required: true },
    label: { type: String, required: true, maxlength: 100 },
    targetRole: String,
    status: { type: String, enum: ["processing", "ready", "failed"], default: "processing" },
    failure: String,
    creditJobId: ObjectId,
    content: {
      _id: false,
      name: { type: String, default: "" },
      location: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      summary: { type: String, default: "" },
      experience: [{ _id: false, title: String, org: String, dates: String, bullets: [String] }],
      projects: [{ _id: false, name: String, detail: String }],
      skills: [String],
      education: [String],
    },
    facts: [String],
    suggestions: [{ _id: false, id: String, section: String, original: String, proposed: String, reason: String, status: { type: String, default: "open" } }],
    missing: [{ _id: false, id: String, section: String, question: String, hint: String, status: { type: String, default: "open" } }],
    score: { type: Number, default: 0 },
    source: { type: String, enum: ["ai", "sample"], default: "ai" },
    pdf: { type: { _id: false, status: String, key: String, failure: String }, default: undefined },
  },
  { timestamps: true, collection: "resumeVersions", optimisticConcurrency: true },
);
schema.index({ candidateId: 1, number: -1 }, { unique: true });

export const ResumeVersion = defineModel<ResumeVersionDoc>("ResumeVersion", schema);
