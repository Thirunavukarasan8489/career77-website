import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

/** Owned by the admin API. This app only reads it. */
export interface TrainingModuleDoc {
  _id: Id;
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  skills: string[];
  lessons: { title: string; body: string }[];
  quiz: { q: string; options: string[]; answer: number; why: string }[];
  published: boolean;
}

const schema = new Schema<TrainingModuleDoc>(
  {
    slug: { type: String, required: true },
    title: String,
    summary: String,
    minutes: Number,
    skills: [String],
    lessons: [{ _id: false, title: String, body: String }],
    quiz: [{ _id: false, q: String, options: [String], answer: Number, why: String }],
    published: { type: Boolean, default: true },
  },
  { collection: "trainingModules" },
);
schema.index({ slug: 1 }, { unique: true });

export const TrainingModule = defineModel<TrainingModuleDoc>("TrainingModule", schema);
