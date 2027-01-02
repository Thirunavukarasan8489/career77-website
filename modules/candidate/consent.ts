import "server-only";
import { Consent, type ConsentDoc, type ConsentKind } from "./consent.model";
import { audit } from "@/modules/audit-log/audit-log.controller";
import { AppError } from "@/utils/errors";

export async function getConsent(userId: string, kind: ConsentKind): Promise<boolean> {
  const latest = await Consent.findOne({ userId, kind }).sort({ createdAt: -1, _id: -1 }).select("granted").lean();
  return latest?.granted ?? false;
}

export async function getConsents(userId: string) {
  const [ai, voice] = await Promise.all([getConsent(userId, "ai_processing"), getConsent(userId, "voice_recording")]);
  return { ai, voice };
}

export async function recordConsent(userId: string, kind: ConsentKind, granted: boolean, source: ConsentDoc["source"]): Promise<void> {
  await Consent.create({ userId, kind, granted, source });
  await audit("consent.change", userId, { kind, granted });
}

/** Every AI feature calls this before it reads the candidate's data. */
export async function assertAiConsent(userId: string): Promise<void> {
  if (!(await getConsent(userId, "ai_processing"))) {
    throw new AppError(403, "AI_CONSENT_REQUIRED", "Turn on AI processing in Settings to use this tool.");
  }
}
