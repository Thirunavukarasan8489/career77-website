import { contactSchema } from "@/modules/support/support.schema";
import { receiveContact } from "@/modules/support/support.controller";
import { route } from "@/middleware/request-wrapper";
import { z } from "zod";

const body = contactSchema.extend({ turnstileToken: z.string().max(4096).optional() });

/** For API clients. The website form uses a Server Action with the same schema and service. */
export const POST = route({ auth: "none", body }, async ({ req, body: { turnstileToken, ...message } }) => {
  await receiveContact(message, req.headers, turnstileToken);
  return { received: true };
});
