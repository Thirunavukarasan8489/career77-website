import "server-only";
import { connectMongo } from "./mongo";
import { AuditLog } from "./models/auditLog";
import { Consent } from "./models/consent";
import { ContactMessage } from "./models/contactMessage";
import { CreditCost } from "./models/creditCost";
import { CreditLedger } from "./models/creditLedger";
import { IdempotencyKey } from "./models/idempotencyKey";
import { Interview } from "./models/interview";
import { Notification } from "./models/notification";
import { Payment } from "./models/payment";
import { Plan } from "./models/plan";
import { Report } from "./models/report";
import { Resume } from "./models/resume";
import { ResumeVersion } from "./models/resumeVersion";
import { Roadmap } from "./models/roadmap";
import { Session } from "./models/session";
import { Subscription } from "./models/subscription";
import { TrainingModule } from "./models/trainingModule";
import { User } from "./models/user";
import { WebhookEvent } from "./models/webhookEvent";

/** Run at deploy time: `npm run db:indexes`. Creates missing indexes and never drops any. */
export async function createIndexes() {
  await connectMongo();
  const models = [
    AuditLog, Consent, ContactMessage, CreditCost, CreditLedger, IdempotencyKey, Interview, Notification, Payment, Plan,
    Report, Resume, ResumeVersion, Roadmap, Session, Subscription, TrainingModule, User, WebhookEvent,
  ];
  await Promise.all(models.map((m) => m.createIndexes()));
  return models.map((m) => m.modelName);
}
