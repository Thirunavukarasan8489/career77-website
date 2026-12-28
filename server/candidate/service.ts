import "server-only";
import type { z } from "zod";
import { Consent } from "@/db/models/consent";
import { CreditLedger } from "@/db/models/creditLedger";
import { Interview } from "@/db/models/interview";
import { Notification } from "@/db/models/notification";
import { Payment } from "@/db/models/payment";
import { Report } from "@/db/models/report";
import { Resume } from "@/db/models/resume";
import { ResumeVersion } from "@/db/models/resumeVersion";
import { Roadmap } from "@/db/models/roadmap";
import { Subscription } from "@/db/models/subscription";
import { User, type UserDoc } from "@/db/models/user";
import { audit } from "@/server/audit/service";
import { revokeAllSessions } from "@/server/auth/session";
import { reverse } from "@/server/credits/service";
import { deleteObject } from "@/server/storage/service";
import { getConsents, recordConsent } from "./consent";
import type { onboardingSchema, profileSchema } from "./schemas";

export async function finishOnboarding(userId: string, v: z.infer<typeof onboardingSchema>): Promise<void> {
  const now = await getConsents(userId);
  if (now.ai !== v.ai) await recordConsent(userId, "ai_processing", v.ai, "onboarding");
  if (now.voice !== v.voice) await recordConsent(userId, "voice_recording", v.voice, "onboarding");
  await User.updateOne({ _id: userId }, { $set: { name: v.name, targetRole: v.targetRole, level: v.level, onboardedAt: new Date() } });
}

export async function updateProfile(userId: string, v: z.infer<typeof profileSchema>): Promise<void> {
  await User.updateOne({ _id: userId }, { $set: v });
}

const strip = "-_id -__v -userId";

/** Everything we hold about the candidate, in one readable file (DPDP access request). */
export async function exportData(userId: string) {
  const mine = { userId };
  const [user, consents, resumes, versions, interviews, reports, roadmap, subscription, credits, payments, notifications] = await Promise.all([
    User.findById(userId).select("-_id name email phone targetRole level createdAt").lean(),
    Consent.find(mine).select(strip).lean(),
    Resume.find(mine).select("-_id fileName contentType size status createdAt").lean(),
    ResumeVersion.find(mine).select("-_id number label targetRole content facts suggestions missing score createdAt").lean(),
    Interview.find(mine).select("-_id role level mode type status startedAt endedAt turns recording").lean(),
    Report.find(mine).select(`${strip} -interviewId`).lean(),
    Roadmap.findOne(mine).select("-_id modules.slug modules.reason modules.lessonsDone modules.quizCorrect modules.completedAt").lean(),
    Subscription.findOne(mine).select("-_id planCode status periodStart periodEnd").lean(),
    CreditLedger.find(mine).select("-_id type amount status reason createdAt").lean(),
    Payment.find(mine).select("-_id orderId planName amountPaise credits status paidAt createdAt").lean(),
    Notification.find(mine).select("-_id text createdAt").lean(),
  ]);
  await audit("data.export", userId);
  return { exportedAt: new Date().toISOString(), profile: user, consents, resumes, resumeVersions: versions, interviews, reports, roadmap, subscription, credits, payments, notifications };
}

/**
 * Removes the candidate's content and identity. Payment, credit and consent records stay, linked only to an
 * anonymous id, because they are financial and legal records.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const mine = { userId };
  // Sign-in stops first. If a later step fails, running this again finishes the work.
  await revokeAllSessions(userId);
  const [resumes, versions, open] = await Promise.all([
    Resume.find(mine).select("storageKey").lean(),
    ResumeVersion.find(mine).select("pdf").lean(),
    CreditLedger.find({ userId, status: "reserved" }).select("_id").lean(),
  ]);
  for (const r of open) await reverse(String(r._id), "account_deleted");
  await Promise.all([...resumes.map((r) => r.storageKey), ...versions.flatMap((v) => (v.pdf?.key ? [v.pdf.key] : []))].map(deleteObject));
  await Promise.all([
    Resume.deleteMany(mine), ResumeVersion.deleteMany(mine), Interview.deleteMany(mine), Report.deleteMany(mine),
    Roadmap.deleteMany(mine), Notification.deleteMany(mine), Subscription.deleteMany(mine),
  ]);
  await User.updateOne({ _id: userId }, { $set: { name: "Deleted account", deletedAt: new Date() }, $unset: { email: 1, phone: 1, targetRole: 1, level: 1 } });
  await audit("account.delete", userId);
}

export type Profile = { name: string; contact: string; targetRole: string; level: NonNullable<UserDoc["level"]> };
export const toProfile = (u: UserDoc): Profile => ({ name: u.name, contact: u.email ?? u.phone ?? "", targetRole: u.targetRole ?? "", level: u.level ?? "fresher" });
