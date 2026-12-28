import "server-only";
import type { z } from "zod";
import { enqueue } from "@/jobs/queues";
import { connectMongo } from "@/db/mongo";
import { ContactMessage } from "@/db/models/contactMessage";
import { env } from "@/lib/env";
import { verifyTurnstile } from "@/server/auth/turnstile";
import { contactEmail } from "@/server/notification/templates";
import { clientIp, limitBy } from "@/server/shared/rate-limit";
import { CONTACT_TOPICS, type contactSchema } from "./schemas";

/** The message is saved first, so nothing is lost if the email cannot be sent. */
export async function receiveContact(v: z.infer<typeof contactSchema>, headers: Headers, turnstileToken?: string): Promise<void> {
  const ip = clientIp(headers);
  await limitBy("contact", `ip:${ip}`, 5, 3600);
  await verifyTurnstile(turnstileToken, ip);
  await connectMongo();
  await ContactMessage.create(v);
  const topic = CONTACT_TOPICS.find((t) => t.value === v.topic)?.label ?? v.topic;
  if (env.SUPPORT_INBOX) await enqueue("email", { to: env.SUPPORT_INBOX, ...contactEmail(topic, v.name, v.email, v.message) });
}
