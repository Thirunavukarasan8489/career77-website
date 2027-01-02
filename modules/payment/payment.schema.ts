import { z } from "zod";

export const createOrderSchema = z.strictObject({
  planKey: z.string().regex(/^[\w-]{2,40}$/),
  phone: z.string().trim().regex(/^(?:\+?91)?[6-9]\d{9}$/, "Enter a 10-digit mobile number.").optional(),
});
