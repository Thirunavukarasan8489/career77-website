import "server-only";
import { z } from "zod";
import { consentSchema, deleteSchema, onboardingSchema, profileSchema } from "@/modules/candidate/candidate.schema";
import { sendOtpSchema, verifyOtpSchema } from "@/modules/auth/auth.schema";
import { controlSchema, createInterviewSchema, turnSchema } from "@/modules/interview/interview.schema";
import { createOrderSchema } from "@/modules/payment/payment.schema";
import { suggestionSchema, uploadUrlSchema } from "@/modules/resume/resume.schema";
import { contactSchema } from "@/modules/support/support.schema";

type Op = [method: "get" | "post" | "patch", path: string, summary: string, auth: boolean, body?: z.ZodType];

const ops: Op[] = [
  ["post", "/auth/otp/send", "Send a sign-in code", false, sendOtpSchema],
  ["post", "/auth/otp/resend", "Send the code again", false],
  ["post", "/auth/otp/verify", "Check the code and start a session", false, verifyOtpSchema],
  ["post", "/auth/refresh", "Rotate the session cookies", false],
  ["post", "/auth/logout", "End this session", false],
  ["post", "/auth/logout-everywhere", "End every session of this account", true],
  ["get", "/me", "Profile and credit balance", true],
  ["patch", "/me", "Change the profile", true, profileSchema],
  ["post", "/me/onboarding", "Save the first profile and the consents", true, onboardingSchema],
  ["post", "/me/consents", "Give or withdraw a consent", true, consentSchema],
  ["post", "/me/delete", "Delete the account", true, deleteSchema],
  ["get", "/me/export", "Download all personal data", true],
  ["post", "/resumes/upload-url", "Get a signed upload address", true, uploadUrlSchema],
  ["get", "/resumes/{id}", "Upload status", true],
  ["post", "/resumes/{id}", "Confirm the upload and start the review", true],
  ["post", "/resumes/{id}/suggestions/{sid}", "Accept, edit or reject a suggestion", true, suggestionSchema],
  ["get", "/resumes/{id}/pdf", "PDF status and download address", true],
  ["post", "/resumes/{id}/pdf", "Start a PDF export", true],
  ["post", "/interviews", "Start an interview (Idempotency-Key header required)", true, createInterviewSchema],
  ["get", "/interviews/{id}", "Interview state", true],
  ["post", "/interviews/{id}/turn", "Answer and stream the next question (SSE)", true, turnSchema],
  ["post", "/interviews/{id}/control", "Pause, resume or switch to text", true, controlSchema],
  ["post", "/interviews/{id}/end", "End the interview", true],
  ["post", "/interviews/{id}/voice-token", "Short-lived voice token", true],
  ["get", "/reports/{id}", "Interview report", true],
  ["get", "/credits", "Balance and ledger page", true],
  ["post", "/payments/orders", "Create a payment order", true, createOrderSchema],
  ["get", "/payments/orders/{id}", "Verified payment status", true],
  ["get", "/payments/orders/{id}/receipt", "Download the receipt", true],
  ["post", "/contact", "Send a support message", false, contactSchema],
];

export function openApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const [method, path, summary, auth, body] of ops) {
    const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "string" } }));
    (paths[path] ??= {})[method] = {
      summary,
      parameters,
      security: auth ? [{ session: [] }] : [],
      ...(body ? { requestBody: { required: true, content: { "application/json": { schema: z.toJSONSchema(body, { io: "input" }) } } } } : {}),
      responses: { 200: { description: "{ data }" }, default: { description: "{ error: { code, message, requestId } }" } },
    };
  }
  return {
    openapi: "3.1.0",
    info: { title: "Career77 candidate API", version: "1", description: "Writes need an Origin that matches the site and the c77_csrf cookie repeated in the x-csrf-token header." },
    servers: [{ url: "/api/v1" }],
    components: { securitySchemes: { session: { type: "apiKey", in: "cookie", name: "__Host-c77_at" } } },
    paths,
  };
}
