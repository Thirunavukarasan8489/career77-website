import "server-only";
import type { SESClient } from "@aws-sdk/client-ses";
import type { SNSClient } from "@aws-sdk/client-sns";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env, isProduction } from "@/config/env";

type Mail = { to: string; subject: string; text: string; html?: string };

/** Without SES or SNS, development messages land in .data/outbox so codes are never written to a log. */
async function devOutbox(kind: "email" | "sms", to: string, text: string): Promise<void> {
  if (isProduction) throw new Error(`${kind} is not configured`);
  const dir = path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  const body = `To: ${to}\n\n${text}\n`;
  await writeFile(path.join(dir, `${kind}-latest.txt`), body, "utf8");
  await writeFile(path.join(dir, `${kind}-${to.replace(/[^\w.-]+/g, "_")}.txt`), body, "utf8");
}

// One client each for the whole process, so its connections are used again.
let ses: SESClient | undefined;
let sns: SNSClient | undefined;

export async function sendEmail(mail: Mail): Promise<void> {
  if (!env.SES_FROM) return devOutbox("email", mail.to, `${mail.subject}\n\n${mail.text}`);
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

/** Indian SMS needs a sender id plus the DLT entity and template ids registered with the operator. */
export async function sendSms(to: string, text: string): Promise<void> {
  if (!env.SMS_SENDER_ID) return devOutbox("sms", to, text);
  const { SNSClient: Client, PublishCommand } = await import("@aws-sdk/client-sns");
  const attr = (v: string) => ({ DataType: "String", StringValue: v });
  await (sns ??= new Client({ region: env.AWS_REGION })).send(
    new PublishCommand({
      PhoneNumber: to,
      Message: text,
      MessageAttributes: {
        "AWS.SNS.SMS.SMSType": attr("Transactional"),
        "AWS.SNS.SMS.SenderID": attr(env.SMS_SENDER_ID),
        ...(env.SMS_DLT_ENTITY_ID ? { "AWS.MM.SMS.EntityId": attr(env.SMS_DLT_ENTITY_ID) } : {}),
        ...(env.SMS_DLT_TEMPLATE_ID ? { "AWS.MM.SMS.TemplateId": attr(env.SMS_DLT_TEMPLATE_ID) } : {}),
      },
    }),
  );
}
