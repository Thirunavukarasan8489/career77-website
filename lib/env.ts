// import "server-only";
// import { z } from "zod";

// /** Lets a production build use the local stand-ins on this machine (browser tests). Ignored on any address but localhost. */
// const localPreview = process.env.LOCAL_PREVIEW === "1" && /^http:\/\/localhost(:\d+)?$/.test(process.env.SITE_URL ?? "");
// const isProd = process.env.NODE_ENV === "production" && !localPreview;

// /** Required in production. In development and tests a missing value falls back to a local default. */
// const need = <T extends z.ZodType<string>>(schema: T, dev: string) => (isProd ? schema : schema.default(dev as never));
// /** Required in production, simply absent in development (the code then uses a local stand-in). */
// const service = <T extends z.ZodType>(schema: T) => (isProd ? schema : schema.optional());

// const schema = z.object({
//   NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
//   SITE_URL: need(z.url(), "http://localhost:3000"),

//   MONGODB_URI: need(z.string().startsWith("mongodb"), "mongodb://127.0.0.1:27017/career77-website"),
//   REDIS_URL: service(z.string().startsWith("redis")),

//   JWT_ACCESS_SECRET: need(z.string().min(48), "development-only-access-secret-do-not-use-in-production"),
//   OTP_PEPPER: need(z.string().min(32), "development-only-otp-pepper-do-not-use"),
//   CSRF_SECRET: need(z.string().min(32), "development-only-csrf-secret-do-not-use"),
//   REVALIDATE_SECRET: need(z.string().min(32), "development-only-revalidate-secret-x"),
//   TURNSTILE_SECRET: service(z.string().min(10)),
//   TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),

//   AWS_REGION: z.literal("ap-south-1").default("ap-south-1"),
//   S3_RESUME_BUCKET: service(z.string().min(3)),
//   S3_ENDPOINT: z.url().optional(),
//   SES_FROM: service(z.email()),
//   SMS_SENDER_ID: z.string().min(3).max(11).optional(),
//   SMS_DLT_ENTITY_ID: z.string().min(3).optional(),
//   SMS_DLT_TEMPLATE_ID: z.string().min(3).optional(),
//   SUPPORT_INBOX: z.email().optional(),

//   CASHFREE_APP_ID: service(z.string().min(5)),
//   CASHFREE_SECRET: service(z.string().min(10)),
//   CASHFREE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
//   CASHFREE_API_VERSION: z.string().default("2025-01-01"),

//   ANTHROPIC_API_KEY: service(z.string().min(20)),
//   AI_MODEL_FAST: need(z.string().min(3), "claude-haiku-5-5"),
//   AI_MODEL_ANALYSIS: need(z.string().min(3), "claude-sonnet-5-5"),
//   /** "none" until a voice provider is chosen (spec 4.2). "mock" shows the voice screen without audio; never in production. */
//   VOICE_PROVIDER: (isProd ? z.enum(["none"]) : z.enum(["none", "mock"])).default("none"),

//   RESUME_MAX_MB: z.coerce.number().min(1).max(20).default(5),
//   LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
// });

// export type Env = z.infer<typeof schema>;

// function load(): Env {
//   // An empty line in .env means "not set".
//   const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
//   const parsed = schema.safeParse(raw);
//   if (!parsed.success) {
//     const names = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n  ");
//     throw new Error(`Environment is not valid:\n  ${names}`); // names and rules only, never values
//   }
//   return parsed.data;
// }

// let cached: Env | undefined;

// /** Called at server and worker start, so a bad configuration stops the process instead of a request. */
// export function validateEnv(): Env {
//   return (cached ??= load());
// }

// /** Read lazily, so `next build` does not need production secrets. */
// export const env: Env = new Proxy({} as Env, {
//   get: (_t, key) => validateEnv()[key as keyof Env],
// });

// export const isProduction = isProd;


import "server-only";
import { z } from "zod";

/** Real production hosts. Demo mode is refused on these, whatever DEMO_MODE says. */
const LIVE_HOSTS = ["career77-website.vercel.app", "https://career77-website.vercel.app/"]; // replace with the real domain(s)

const siteUrl = process.env.SITE_URL ?? "";
const siteHost = (() => {
  try {
    return new URL(siteUrl).hostname;
  } catch {
    return "";
  }
})();

/** Lets a production build use the local stand-ins on this machine (browser tests). Ignored on any address but localhost. */
const localPreview = process.env.LOCAL_PREVIEW === "1" && /^http:\/\/localhost(:\d+)?$/.test(siteUrl);

/**
 * Client demo before the paid keys exist. Only on a preview host (*.vercel.app or one listed in DEMO_HOSTS),
 * never on a live host. Uses the same local stand-ins as development: sample AI output, OTP shown on screen,
 * Cashfree sandbox or mock payment, no captcha. The four secrets must be its own.
 */
const demoHosts = (process.env.DEMO_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean);
const demoMode =
  process.env.DEMO_MODE === "1" &&
  !LIVE_HOSTS.includes(siteHost) &&
  (siteHost.endsWith(".vercel.app") || demoHosts.includes(siteHost));

if (process.env.DEMO_MODE === "1" && !demoMode) {
  // Fail loudly instead of quietly running a demo on the real site.
  throw new Error("DEMO_MODE=1 is only allowed on a preview host (*.vercel.app or DEMO_HOSTS), never on the live domain.");
}

const isProd = process.env.NODE_ENV === "production" && !localPreview && !demoMode;

/** Required in production. In development, tests and demo a missing value falls back to a local default. */
const need = <T extends z.ZodType<string>>(schema: T, dev: string) => (isProd ? schema : schema.default(dev as never));
/** Required in production and in a demo, because anyone can reach both. The values below are public: they are in the code. */
const secret = (min: number, dev: string) => {
  const own = z.string().min(min).refine((v) => !v.startsWith("development-only"), { message: "must be your own secret value" });
  return isProd || demoMode ? own : z.string().min(min).default(dev);
};
/** Required in production, simply absent in development and demo (the code then uses a local stand-in). */
const service = <T extends z.ZodType>(schema: T) => (isProd ? schema : schema.optional());

/**
 * Both apps use names such as `users` and `creditCosts` for different records. Until step 8 of the guide this app
 * must not open the admin's database: pages would break, and candidates would be saved among the admins.
 */
const ADMIN_DATABASE = /^mongodb(?:\+srv)?:\/\/[^/]+\/career77_(?:dev|staging|prod)(?:\?|$)/;

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SITE_URL: need(z.url(), "http://localhost:3000"),

  MONGODB_URI: need(
    z.string().startsWith("mongodb").refine((uri) => !ADMIN_DATABASE.test(uri), { message: "is the database of the admin panel. Use this app's own one, such as career77-website" }),
    "mongodb://127.0.0.1:27017/career77-website",
  ),
  REDIS_URL: service(z.string().startsWith("redis")),

  JWT_ACCESS_SECRET: secret(48, "development-only-access-secret-do-not-use-in-production"),
  OTP_PEPPER: secret(32, "development-only-otp-pepper-do-not-use"),
  CSRF_SECRET: secret(32, "development-only-csrf-secret-do-not-use"),
  REVALIDATE_SECRET: secret(32, "development-only-revalidate-secret-x"),
  TURNSTILE_SECRET: service(z.string().min(10)),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),

  AWS_REGION: z.literal("ap-south-1").default("ap-south-1"),
  S3_RESUME_BUCKET: service(z.string().min(3)),
  S3_ENDPOINT: z.url().optional(),
  SES_FROM: service(z.email()),
  SMS_SENDER_ID: z.string().min(3).max(11).optional(),
  SMS_DLT_ENTITY_ID: z.string().min(3).optional(),
  SMS_DLT_TEMPLATE_ID: z.string().min(3).optional(),
  SUPPORT_INBOX: z.email().optional(),

  CASHFREE_APP_ID: service(z.string().min(5)),
  CASHFREE_SECRET: service(z.string().min(10)),
    CASHFREE_ENV: z
    .enum(["sandbox", "production"])
    .default("sandbox")
    .refine((v) => isProd || v === "sandbox", { message: 'must be "sandbox" outside production' }), // demo can never take real money
  CASHFREE_API_VERSION: z.string().default("2025-01-01"),

  ANTHROPIC_API_KEY: service(z.string().min(20)),
  AI_MODEL_FAST: need(z.string().min(3), "claude-haiku-5-5"),
  AI_MODEL_ANALYSIS: need(z.string().min(3), "claude-sonnet-5-5"),
  /** "none" until a voice provider is chosen (spec 4.2). "mock" shows the voice screen without audio; never in production. */
    /** "none" until a voice provider is chosen (spec 4.2). "mock" shows the voice screen without audio; never in production. */
  VOICE_PROVIDER: z
    .enum(["none", "mock"])
    .default(demoMode ? "mock" : "none")
    .refine((v) => !isProd || v === "none", { message: 'must be "none" in production' }),

  RESUME_MAX_MB: z.coerce.number().min(1).max(20).default(5),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).catch("info"), // a bad value never stops the app
});

export type Env = z.infer<typeof schema>;

/** Placeholder values such as XXX count as "not set", so a stand-in is used (or, in production, the key is reported missing). */
const PLACEHOLDER = /^(x{2,}|todo|tbd|changeme|change-me|placeholder|your[-_].*|<.*>)$/i;

function load(): Env {
  const raw = Object.fromEntries(
    Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== "" && !PLACEHOLDER.test(v.trim())),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n  ");
    throw new Error(`Environment is not valid:\n  ${names}`); // names and rules only, never values
  }
  return parsed.data;
}

let cached: Env | undefined;

/** Called at server and worker start, so a bad configuration stops the process instead of a request. */
export function validateEnv(): Env {
  return (cached ??= load());
}

/** Read lazily, so `next build` does not need production secrets. */
export const env: Env = new Proxy({} as Env, {
  get: (_t, key) => validateEnv()[key as keyof Env],
});

export const isProduction = isProd;
/** True only for the client demo on a preview host. Use it to show the "Demo: sample data" banner and the on-screen OTP. */
export const isDemo = demoMode;