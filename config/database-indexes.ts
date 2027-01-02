import "server-only";
import { connectDatabase } from "./database";
import { CandidateActivityLog } from "@/modules/activity-log/activity-log.model";
import { CandidateConsent } from "@/modules/candidate/candidate-consent.model";
import { ContactMessage } from "@/modules/support/contact-message.model";
import { CreditBalance } from "@/modules/credit/credit-balance.model";
import { CreditBatch } from "@/modules/credit/credit-batch.model";
import { CreditCost } from "@/modules/credit/credit-cost.model";
import { CreditLedgerEntry } from "@/modules/credit/credit-ledger-entry.model";
import { CreditPack } from "@/modules/credit-pack/credit-pack.model";
import { IdempotencyKey } from "@/modules/credit/idempotency-key.model";
import { SignUpCredit } from "@/modules/credit/sign-up-credit.model";
import { Interview } from "@/modules/interview/interview.model";
import { Notification } from "@/modules/notification/notification.model";
import { Payment } from "@/modules/payment/payment.model";
import { PortalJob } from "@/jobs/portal-job.model";
import { SubscriptionPlan } from "@/modules/subscription/subscription-plan.model";
import { Report } from "@/modules/report/report.model";
import { Resume } from "@/modules/resume/resume.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { Roadmap } from "@/modules/roadmap/roadmap.model";
import { Session } from "@/modules/auth/session.model";
import { Subscription } from "@/modules/subscription/subscription.model";
import { TrainingModule } from "@/modules/training/training-module.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { TemporaryValue } from "@/utils/temporary-values";
import { WebhookEvent } from "@/modules/payment/webhook-event.model";

/** Run at deploy time: `npm run db:indexes`. Creates missing indexes and never drops any. */
export async function createIndexes() {
  await connectDatabase();
  const models = [
    Candidate, CandidateActivityLog, CandidateConsent, ContactMessage, CreditBalance, CreditBatch, CreditCost, CreditLedgerEntry, CreditPack, IdempotencyKey, Interview, Notification, Payment, PortalJob,
    Report, Resume, ResumeVersion, Roadmap, Session, SignUpCredit, Subscription, SubscriptionPlan, TemporaryValue, TrainingModule, WebhookEvent,
  ];
  await Promise.all(models.map((m) => m.createIndexes()));
  return models.map((m) => m.modelName);
}
