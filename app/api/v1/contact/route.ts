import { contactSchema } from "@/modules/support/support.schema";
import { saveContactMessage } from "@/modules/support/support.controller";
import { apiRoute } from "@/middleware/api-route";
import { z } from "zod";

const body = contactSchema.extend({ turnstileToken: z.string().max(4096).optional() });

/** For API clients. The website form uses a Server Action with the same schema and service. */
export const POST = apiRoute({ auth: "none", body }, async ({ req, body: { turnstileToken, ...message } }) => {
  await saveContactMessage(message, req.headers, turnstileToken);
  return { received: true };
});
