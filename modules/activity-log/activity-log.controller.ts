import "server-only";
import { CandidateActivityLog } from "./activity-log.model";
import { logger } from "@/config/logger";

/** Records what a candidate did. Detail holds ids and flags only, never personal content. */
export async function recordActivity(action: string, candidateId?: string, detail?: Record<string, string | number | boolean>): Promise<void> {
  try {
    await CandidateActivityLog.create({ action, candidateId, detail });
  } catch (err) {
    logger.error({ err, action }, "activity log write failed");
  }
}
