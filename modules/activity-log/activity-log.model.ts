import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface CandidateActivityLogDoc {
  _id: Id;
  candidateId?: Id;
  action: string;
  detail?: Record<string, string | number | boolean>;
  createdAt: Date;
}

const schema = new Schema<CandidateActivityLogDoc>(
  { candidateId: ObjectId, action: { type: String, required: true }, detail: Schema.Types.Mixed },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "candidateActivityLogs" },
);
schema.index({ candidateId: 1, createdAt: -1 });

export const CandidateActivityLog = defineModel<CandidateActivityLogDoc>("CandidateActivityLog", schema);
