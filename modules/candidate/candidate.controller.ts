import "server-only";
import type { z } from "zod";
import { CandidateConsent } from "./candidate-consent.model";
import { CreditLedger } from "@/modules/credit/credit-ledger.model";
import { Interview } from "@/modules/interview/interview.model";
import { Notification } from "@/modules/notification/notification.model";
import { Payment } from "@/modules/payment/payment.model";
import { Report } from "@/modules/report/report.model";
import { Resume } from "@/modules/resume/resume.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { Roadmap } from "@/modules/roadmap/roadmap.model";
import { Subscription } from "@/modules/subscription/subscription.model";
import { buildSearchWords, Candidate, type CandidateDoc } from "./candidate.model";
import { recordActivity } from "@/modules/activity-log/activity-log.controller";
import { revokeAllSessions } from "@/modules/auth/session";
import { reverse } from "@/modules/credit/credit.controller";
import { deleteFolder } from "@/utils/storage";
import { recordConsent } from "./candidate-consent";
import type { AccountType, Level, onboardingSchema, profileSchema } from "./candidate.schema";

type Owner = Pick<CandidateDoc, "_id" | "email" | "phone">;

const profileFields = (owner: Owner, { name, accountType, targetRoleName, level }: z.infer<typeof profileSchema>) => ({
  name, accountType, targetRoleName, level, searchWords: buildSearchWords(name, owner.email, owner.phone),
});

export async function finishOnboarding(owner: Owner, v: z.infer<typeof onboardingSchema>): Promise<void> {
  const candidateId = String(owner._id);
  await recordConsent(candidateId, "ai_processing", v.ai, "sign_up");
  await recordConsent(candidateId, "voice_recording", v.voice, "sign_up");
  await Candidate.updateOne({ _id: owner._id }, { $set: { ...profileFields(owner, v), onboardedAt: new Date() } });
}

export async function updateProfile(owner: Owner, v: z.infer<typeof profileSchema>): Promise<void> {
  await Candidate.updateOne({ _id: owner._id }, { $set: profileFields(owner, v) });
}

const strip = "-_id -__v -candidateId";

/** Everything we hold about the candidate, in one readable file (DPDP access request). */
export async function exportData(candidateId: string) {
  const mine = { candidateId };
  const [candidate, consents, resumes, versions, interviews, reports, roadmap, subscription, credits, payments, notifications] = await Promise.all([
    Candidate.findById(candidateId).select("-_id name email phone accountType targetRoleName level createdAt").lean(),
    CandidateConsent.find(mine).select(strip).lean(),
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
  await recordActivity("data.export", candidateId);
  return { exportedAt: new Date().toISOString(), profile: candidate, consents, resumes, resumeVersions: versions, interviews, reports, roadmap, subscription, credits, payments, notifications };
}

/**
 * Removes the candidate's content and identity. Payment, credit and consent records stay, linked only to an
 * anonymous id, because they are financial and legal records.
 */
export async function deleteAccount(candidateId: string): Promise<void> {
  const mine = { candidateId };
  // Sign-in stops first. If a later step fails, running this again finishes the work.
  await revokeAllSessions(candidateId);
  const open = await CreditLedger.find({ candidateId, status: "reserved" }).select("_id").lean();
  for (const r of open) await reverse(String(r._id), "account_deleted");
  await Promise.all([
    Resume.deleteMany(mine), ResumeVersion.deleteMany(mine), Interview.deleteMany(mine), Report.deleteMany(mine),
    Roadmap.deleteMany(mine), Notification.deleteMany(mine), Subscription.deleteMany(mine),
  ]);
  // After the records: a PDF that is being made right now finds no record any more and removes itself.
  await Promise.all([deleteFolder(`resumes/${candidateId}`), deleteFolder(`exports/${candidateId}`)]);
  await Candidate.updateOne(
    { _id: candidateId },
    {
      $set: { name: "Deleted candidate", email: `deleted-${candidateId}@deleted.invalid`, status: "deleted", currentPlanKey: "free", contentErasedAt: new Date() },
      $unset: { phone: 1, searchWords: 1, targetRoleId: 1, targetRoleName: 1, level: 1, experienceInMonths: 1, city: 1, stateCode: 1 },
    },
  );
  await recordActivity("account.delete", candidateId);
}

export type Profile = { name: string; contact: string; accountType: AccountType | ""; targetRoleName: string; level: Level };
export const toProfile = (c: CandidateDoc): Profile => ({
  name: c.name,
  contact: c.email,
  // Saved as "professional" at sign-up, before anyone asked. So onboarding shows it only when an admin has chosen it.
  accountType: c.onboardedAt || c.addedByAdminId ? c.accountType : "",
  targetRoleName: c.targetRoleName ?? "",
  level: c.level ?? "fresher",
});
