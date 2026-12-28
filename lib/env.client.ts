import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SMS_LOGIN: z.enum(["on", "off"]).default("off"),
});

const blank = (v: string | undefined) => (v === "" ? undefined : v);

// Each key is written out in full because Next.js inlines NEXT_PUBLIC_* by exact text.
export const clientEnv = schema.parse({
  NEXT_PUBLIC_SITE_URL: blank(process.env.NEXT_PUBLIC_SITE_URL),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: blank(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY),
  NEXT_PUBLIC_SMS_LOGIN: blank(process.env.NEXT_PUBLIC_SMS_LOGIN),
});
