import "server-only";
import type { SESClient } from "@aws-sdk/client-ses";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env, isProduction } from "@/config/env";

type Mail = { to: string; subject: string; text: string; html?: string };

/** Without SES, emails of development land in .data/outbox so codes are never written to a log. */
async function saveToOutbox(to: string, text: string): Promise<void> {
  if (isProduction) throw new Error("email is not configured");
  const dir = path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  const body = `To: ${to}\n\n${text}\n`;
  await writeFile(path.join(dir, "email-latest.txt"), body, "utf8");
  await writeFile(path.join(dir, `email-${to.replace(/[^\w.-]+/g, "_")}.txt`), body, "utf8");
}

// One client for the whole process, so its connections are used again.
let ses: SESClient | undefined;

export async function sendEmail(mail: Mail): Promise<void> {
  if (!env.SES_FROM) return saveToOutbox(mail.to, `${mail.subject}\n\n${mail.text}`);
  const { SESClient: Client, SendEmailCommand } = await import("@aws-sdk/client-ses");
  await (ses ??= new Client({ region: env.AWS_REGION })).send(
    new SendEmailCommand({
      Source: `Career77 <${env.SES_FROM}>`,
      Destination: { ToAddresses: [mail.to] },
      Message: {
        Subject: { Data: mail.subject, Charset: "UTF-8" },
        Body: { Text: { Data: mail.text, Charset: "UTF-8" }, ...(mail.html ? { Html: { Data: mail.html, Charset: "UTF-8" } } : {}) },
      },
    }),
  );
}
