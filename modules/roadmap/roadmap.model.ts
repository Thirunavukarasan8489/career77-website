import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface RoadmapModule {
  slug: string;
  reason: string;
  reportId?: Id;
  lessonsDone: number[];
  quizCorrect?: number;
  completedAt?: Date;
  addedAt: Date;
}
export interface RoadmapDoc {
  _id: Id;
  candidateId: Id;
  modules: RoadmapModule[];
}

const schema = new Schema<RoadmapDoc>(
  {
    candidateId: { type: ObjectId, required: true },
    modules: [{ _id: false, slug: String, reason: String, reportId: ObjectId, lessonsDone: [Number], quizCorrect: Number, completedAt: Date, addedAt: Date }],
  },
  { timestamps: true, collection: "roadmaps" },
);
schema.index({ candidateId: 1 }, { unique: true });

export const Roadmap = defineModel<RoadmapDoc>("Roadmap", schema);
