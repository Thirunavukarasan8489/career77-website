import "server-only";
import { env } from "@/config/env";
import { contactEmail } from "@/modules/notification/message-templates";
import { ContactMessage } from "@/modules/support/contact-message.model";
import { CONTACT_TOPICS } from "@/modules/support/support.schema";
import { sendEmail } from "@/utils/email";

/** Tells the support team about a message from the contact form. */
export async function sendContactEmail({ messageId }: { messageId: string }): Promise<void> {
  const message = await ContactMessage.findById(messageId).lean();
  if (!message || !env.SUPPORT_INBOX) return;
  const topic = CONTACT_TOPICS.find((t) => t.value === message.topic)?.label ?? message.topic;
  await sendEmail({ to: env.SUPPORT_INBOX, ...contactEmail(topic, message.name, message.email, message.message) });
}
