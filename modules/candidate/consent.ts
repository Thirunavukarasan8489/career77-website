import "server-only";
import type { ClientSession } from "mongoose";
import { privacyPolicy } from "@/content/legal";
import { recordActivity } from "@/modules/activity-log/activity-log.controller";
import { AppError } from "@/utils/errors";
import { CandidateConsent, type CandidateConsentDoc, type ConsentType } from "./candidate-consent.model";

const findLatest = (candidateId: string, type: ConsentType, session?: ClientSession) =>
  CandidateConsent.findOne({ candidateId, type }).sort({ createdAt: -1, _id: -1 }).select("isGranted policyVersion").session(session ?? null).lean();

export async function getConsent(candidateId: string, type: ConsentType): Promise<boolean> {
  return (await findLatest(candidateId, type))?.isGranted ?? false;
}

export async function getConsents(candidateId: string) {
  const [ai, voice] = await Promise.all([getConsent(candidateId, "ai_processing"), getConsent(candidateId, "voice_recording")]);
  return { ai, voice };
}

/** Saves the candidate's answer. The same answer to the same policy is not saved twice. */
export async function recordConsent(candidateId: string, type: ConsentType, isGranted: boolean, source: CandidateConsentDoc["source"], session?: ClientSession): Promise<void> {
  const latest = await findLatest(candidateId, type, session);
  if (latest?.isGranted === isGranted && latest.policyVersion === privacyPolicy.version) return;
  await CandidateConsent.create([{ candidateId, type, isGranted, source, policyVersion: privacyPolicy.version }], { session });
  if (!session) await recordActivity("consent.change", candidateId, { type, isGranted });
}

/** Every AI feature calls this before it reads the candidate's data. */
export async function assertAiConsent(candidateId: string): Promise<void> {
  if (!(await getConsent(candidateId, "ai_processing"))) {
    throw new AppError(403, "AI_CONSENT_REQUIRED", "Turn on AI processing in Settings to use this tool.");
  }
}
