import "server-only";
import { Schema } from "mongoose";
import { defineModel, type Id } from "@/utils/define-model";

export interface PortalJobDoc {
  _id: Id;
  name: string;
  /** IDs only. Never personal data, tokens or texts. */
  payload: Record<string, string>;
  status: "waiting" | "running" | "completed" | "failed";
  /** Two jobs with the same key are stored once. */
  uniqueKey?: string;
  runAt: Date;
  attemptCount: number;
  /** Only the worker that holds this ID may finish the job. */
  lockId?: string;
  lockedUntil?: Date;
  /** Set when the job has ended. MongoDB then removes it. */
  deleteAt?: Date;
  createdAt: Date;
}

const schema = new Schema<PortalJobDoc>(
  {
    name: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["waiting", "running", "completed", "failed"], required: true, default: "waiting" },
    uniqueKey: String,
    runAt: { type: Date, required: true, default: () => new Date() },
    attemptCount: { type: Number, required: true, default: 0 },
    lockId: String,
    lockedUntil: Date,
    deleteAt: Date,
  },
  // The admin panel has its own list, `backgroundJobs`. Neither app runs the jobs of the other.
  { timestamps: true, minimize: false, collection: "portalJobs" },
);
schema.index({ status: 1, runAt: 1 });
schema.index({ status: 1, lockedUntil: 1 });
schema.index({ uniqueKey: 1 }, { unique: true, partialFilterExpression: { uniqueKey: { $type: "string" } } });
schema.index({ deleteAt: 1 }, { expireAfterSeconds: 0 });

export const PortalJob = defineModel<PortalJobDoc>("PortalJob", schema);
