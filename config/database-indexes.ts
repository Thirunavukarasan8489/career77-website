import "server-only";
import { connectMongo } from "./database";
import { CandidateActivityLog } from "@/modules/activity-log/activity-log.model";
import { CandidateConsent } from "@/modules/candidate/candidate-consent.model";
import { ContactMessage } from "@/modules/support/contact-message.model";
import { CreditCost } from "@/modules/subscription/credit-cost.model";
import { CreditLedger } from "@/modules/credit/credit-ledger.model";
import { IdempotencyKey } from "@/modules/credit/idempotency-key.model";
import { Interview } from "@/modules/interview/interview.model";
import { Notification } from "@/modules/notification/notification.model";
import { Payment } from "@/modules/payment/payment.model";
import { Plan } from "@/modules/subscription/plan.model";
import { Report } from "@/modules/report/report.model";
import { Resume } from "@/modules/resume/resume.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { Roadmap } from "@/modules/roadmap/roadmap.model";
import { Session } from "@/modules/auth/session.model";
import { Subscription } from "@/modules/subscription/subscription.model";
import { TrainingModule } from "@/modules/training/training-module.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { WebhookEvent } from "@/modules/payment/webhook-event.model";

/** Run at deploy time: `npm run db:indexes`. Creates missing indexes and never drops any. */
export async function createIndexes() {
  await connectMongo();
  const models = [
    Candidate, CandidateActivityLog, CandidateConsent, ContactMessage, CreditCost, CreditLedger, IdempotencyKey, Interview, Notification, Payment, Plan,
    Report, Resume, ResumeVersion, Roadmap, Session, Subscription, TrainingModule, WebhookEvent,
  ];
  await Promise.all(models.map((m) => m.createIndexes()));
  return models.map((m) => m.modelName);
}
