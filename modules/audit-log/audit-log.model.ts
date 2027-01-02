import "server-only";
import { Schema } from "mongoose";
import { defineModel, ObjectId, type Id } from "@/utils/define-model";

export interface AuditLogDoc {
  _id: Id;
  userId?: Id;
  action: string;
  detail?: Record<string, string | number | boolean>;
  createdAt: Date;
}

const schema = new Schema<AuditLogDoc>(
  { userId: ObjectId, action: { type: String, required: true }, detail: Schema.Types.Mixed },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "auditLogs" },
);
schema.index({ userId: 1, createdAt: -1 });

export const AuditLog = defineModel<AuditLogDoc>("AuditLog", schema);
