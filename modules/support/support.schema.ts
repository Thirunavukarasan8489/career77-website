import { z } from "zod";

export const CONTACT_TOPICS = [
  { value: "account", label: "Account or login" },
  { value: "payments", label: "Credits and payments" },
  { value: "interview", label: "Interview issue" },
  { value: "privacy", label: "Privacy or deletion" },
  { value: "colleges", label: "Colleges" },
] as const;

export const contactSchema = z.strictObject({
  topic: z.enum(CONTACT_TOPICS.map((t) => t.value) as [string, ...string[]]),
  name: z.string().trim().min(2, "Enter your name.").max(80).regex(/^[^\r\n<>]+$/, "Enter your name without symbols."),
  email: z.email("Enter a valid email.").max(254),
  message: z.string().trim().min(10, "Tell us a little more.").max(4000, "Use 4,000 characters or fewer."),
});
