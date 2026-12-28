import "server-only";
import { AuditLog } from "@/db/models/auditLog";
import { logger } from "@/server/shared/logger";

/** Records who did what. Detail holds ids and flags only, never personal content. */
export async function audit(action: string, userId?: string, detail?: Record<string, string | number | boolean>): Promise<void> {
  try {
    await AuditLog.create({ action, userId, detail });
  } catch (err) {
    logger.error({ err, action }, "audit write failed");
  }
}
