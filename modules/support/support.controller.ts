import "server-only";
import type { z } from "zod";
import { enqueue } from "@/jobs/queue";
import { connectMongo } from "@/config/database";
import { ContactMessage } from "./contact-message.model";
import { env } from "@/config/env";
import { verifyTurnstile } from "@/middleware/captcha";
import { contactEmail } from "@/modules/notification/message-templates";
import { clientIp, limitBy } from "@/middleware/rate-limit";
import { CONTACT_TOPICS, type contactSchema } from "./support.schema";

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
