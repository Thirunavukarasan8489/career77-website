import "server-only";
import type { z } from "zod";
import { addJob } from "@/jobs/job-queue";
import { connectDatabase } from "@/config/database";
import { ContactMessage } from "./contact-message.model";
import { env } from "@/config/env";
import { verifyTurnstile } from "@/middleware/captcha";
import { clientIp, limitRequests } from "@/middleware/rate-limit";
import type { contactSchema } from "./support.schema";

/** The message is saved first, so nothing is lost if the email cannot be sent. */
export async function saveContactMessage(v: z.infer<typeof contactSchema>, headers: Headers, turnstileToken?: string): Promise<void> {
  const ip = clientIp(headers);
  await connectDatabase();
  await limitRequests("contact", `ip:${ip}`, 5, 3600);
  await verifyTurnstile(turnstileToken, ip);
  const message = await ContactMessage.create(v);
  if (env.SUPPORT_INBOX) await addJob("sendContactEmail", { messageId: String(message._id) });
}
