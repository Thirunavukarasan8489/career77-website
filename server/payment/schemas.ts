import { z } from "zod";

export const createOrderSchema = z.strictObject({
  planCode: z.string().regex(/^[a-z0-9-]{2,40}$/),
  phone: z.string().trim().regex(/^(?:\+?91)?[6-9]\d{9}$/, "Enter a 10-digit mobile number.").optional(),
});
