import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";
import type { AccountType, Level } from "./candidate.schema";

export type CandidateStatus = "active" | "suspended" | "deletion_requested" | "deleted";

/** Shared with the admin panel. The fields and who may write them are in the shared data contract. */
export interface CandidateDoc {
  _id: Id;
  name: string;
  email: string;
  isEmailVerified: boolean;
  phone?: string;
  isPhoneVerified: boolean;
  /** Lets admins search. Build it with buildSearchWords() whenever name, email or phone changes. */
  searchWords: string[];
  accountType: AccountType;
  targetRoleId?: Id;
  targetRoleName?: string;
  experienceInMonths?: number;
  city?: string;
  stateCode?: string;
  status: CandidateStatus;
  hasPaymentIssue: boolean;
  currentPlanKey: string;
  completedInterviewCount: number;
  /** Only on accounts that an admin added. */
  addedByAdminId?: Id;
  lastActiveAt?: Date;
  suspendedAt?: Date;
  suspensionReason?: string;
  createdAt: Date;

  // Fields that only this app uses. An account added by an admin doesn't have them yet.
  level?: Level;
  onboardedAt?: Date;
  /** Raised to end every access token at once. */
  tokenVersion?: number;
  contentErasedAt?: Date;
  /** Touched inside every ledger write, so two writes for one candidate cannot run side by side. Goes away in step 3. */
  creditSeq?: number;
}

const schema = new Schema<CandidateDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    isEmailVerified: { type: Boolean, required: true, default: false },
    phone: { type: String, maxlength: 16 },
    isPhoneVerified: { type: Boolean, required: true, default: false },
    searchWords: { type: [String], default: [] },
    accountType: { type: String, enum: ["student", "professional"], required: true },
    targetRoleId: ObjectId,
    targetRoleName: { type: String, maxlength: 80 },
    experienceInMonths: { type: Number, min: 0 },
    city: String,
    stateCode: String,
    status: { type: String, enum: ["active", "suspended", "deletion_requested", "deleted"], required: true, default: "active" },
    hasPaymentIssue: { type: Boolean, required: true, default: false },
    currentPlanKey: { type: String, required: true, default: "free" },
    completedInterviewCount: { type: Number, required: true, default: 0 },
    addedByAdminId: { type: ObjectId, immutable: true },
    lastActiveAt: Date,
    suspendedAt: Date,
    suspensionReason: String,
    level: { type: String, enum: ["fresher", "mid", "senior"] },
    onboardedAt: Date,
    tokenVersion: { type: Number, default: 0 },
    contentErasedAt: Date,
    creditSeq: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "candidates" },
);
// The same indexes as in the contract. From step 8 on, the admin repo creates them.
schema.index({ email: 1 }, { unique: true });
schema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
schema.index({ searchWords: 1 });
schema.index({ targetRoleId: 1 }, { sparse: true });
schema.index({ lastActiveAt: -1, _id: -1 });
schema.index({ createdAt: -1, _id: -1 });
schema.index({ status: 1, lastActiveAt: -1, _id: -1 });
schema.index({ currentPlanKey: 1, lastActiveAt: -1, _id: -1 });
schema.index({ hasPaymentIssue: 1, lastActiveAt: -1, _id: -1 }, { partialFilterExpression: { hasPaymentIssue: true } });

export const Candidate = defineModel<CandidateDoc>("Candidate", schema);

/** The same words as buildCandidateSearchWords() in the admin panel, or its search finds nobody. */
export function buildSearchWords(name: string, email: string, phone?: string): string[] {
  const words = [...name.toLowerCase().split(/\s+/), name.toLowerCase(), email.toLowerCase()];
  if (phone) words.push(phone, phone.slice(-10));
  return [...new Set(words.filter(Boolean))];
}
