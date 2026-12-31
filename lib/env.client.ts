// import { z } from "zod";

// const schema = z.object({
//   NEXT_PUBLIC_SITE_URL: z.url().optional(),
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
//   NEXT_PUBLIC_SMS_LOGIN: z.enum(["on", "off"]).default("off"),
// });

// const blank = (v: string | undefined) => (v === "" ? undefined : v);

// // Each key is written out in full because Next.js inlines NEXT_PUBLIC_* by exact text.
// export const clientEnv = schema.parse({
//   NEXT_PUBLIC_SITE_URL: blank(process.env.NEXT_PUBLIC_SITE_URL),
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY: blank(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY),
//   NEXT_PUBLIC_SMS_LOGIN: blank(process.env.NEXT_PUBLIC_SMS_LOGIN),
// });

import { z } from "zod";

/** Empty values and placeholders such as XXX count as "not set". */
const PLACEHOLDER = /^(x{2,}|todo|tbd|changeme|change-me|placeholder|your[-_].*|<.*>)$/i;
const blank = (v: string | undefined) => {
  const t = v?.trim();
  return t && !PLACEHOLDER.test(t) ? t : undefined;
};

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().catch("http://localhost:3000"),
  /** Absent means no captcha widget (development and demo). The server still decides whether a captcha is required. */
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(10).optional().catch(undefined),
  /** SMS login stays "off" until DLT registration is approved (additional scope). */
  NEXT_PUBLIC_SMS_LOGIN: z.enum(["on", "off"]).catch("off"),
});

export type ClientEnv = z.infer<typeof schema>;

// Each key is written out in full because Next.js inlines NEXT_PUBLIC_* by exact text.
export const clientEnv: ClientEnv = schema.parse({
  NEXT_PUBLIC_SITE_URL: blank(process.env.NEXT_PUBLIC_SITE_URL),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: blank(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY),
  NEXT_PUBLIC_SMS_LOGIN: blank(process.env.NEXT_PUBLIC_SMS_LOGIN),
});