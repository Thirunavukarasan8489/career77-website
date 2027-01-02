import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const SECRETS = ["JWT_ACCESS_SECRET", "OTP_PEPPER", "CSRF_SECRET", "REVALIDATE_SECRET"];

async function start(values: Record<string, string>) {
  for (const name of [...SECRETS, "MONGODB_URI", "DEMO_HOSTS", "LOCAL_PREVIEW"]) vi.stubEnv(name, "");
  for (const [k, v] of Object.entries(values)) vi.stubEnv(k, v);
  vi.resetModules();
  const { validateEnv } = await import("@/config/env");
  return validateEnv();
}
const demo = { NODE_ENV: "production", DEMO_MODE: "1", SITE_URL: "https://preview-of-the-site.vercel.app" };

describe("demo mode", () => {
  it("doesn't start with the secrets that are written in the code", async () => {
    await expect(start(demo)).rejects.toThrow(/JWT_ACCESS_SECRET[\s\S]*OTP_PEPPER[\s\S]*CSRF_SECRET[\s\S]*REVALIDATE_SECRET/);
  });
  it("doesn't accept them when they are copied into the settings", async () => {
    await expect(start({ ...demo, ...Object.fromEntries(SECRETS.map((s) => [s, "development-only-access-secret-do-not-use-in-production"])) })).rejects.toThrow(/JWT_ACCESS_SECRET/);
  });
  it("starts with its own secrets and without paid keys", async () => {
    const env = await start({ ...demo, ...Object.fromEntries(SECRETS.map((s) => [s, `${s}-${"x".repeat(50)}`])) });
    expect(env.JWT_ACCESS_SECRET).toContain("JWT_ACCESS_SECRET-");
  });
});

it("development still starts without any setting", async () => {
  expect((await start({ NODE_ENV: "development", DEMO_MODE: "", SITE_URL: "" })).SITE_URL).toBe("http://localhost:3000");
});

it("refuses the database of the admin panel, where the same collections hold other records", async () => {
  await expect(start({ NODE_ENV: "development", MONGODB_URI: "mongodb://127.0.0.1:27017/career77_dev" })).rejects.toThrow(/MONGODB_URI: .*admin panel/);
  await expect(start({ NODE_ENV: "development", MONGODB_URI: "mongodb://user:word@host-1:27017,host-2:27017/career77_dev?replicaSet=rs0" })).rejects.toThrow(/admin panel/);
  expect((await start({ NODE_ENV: "development", MONGODB_URI: "mongodb://127.0.0.1:27017/career77-website" })).MONGODB_URI).toContain("career77-website");
});

describe(".env.example", () => {
  const sample = Object.fromEntries(Object.entries(parseEnv(readFileSync(".env.example", "utf8"))).map(([k, v]) => [k, v ?? ""]));
  it("starts development as it is, without switching on an outside service", async () => {
    const env = await start({ ...sample, NODE_ENV: "development" });
    expect(env.MONGODB_URI).toContain("127.0.0.1");
    for (const name of ["REDIS_URL", "TURNSTILE_SECRET", "S3_RESUME_BUCKET", "S3_ENDPOINT", "SES_FROM", "SUPPORT_INBOX", "SMS_SENDER_ID", "CASHFREE_APP_ID", "CASHFREE_SECRET", "ANTHROPIC_API_KEY"] as const) expect(env[name], name).toBeUndefined();
  });
  it("does not start production, because samples are not secrets", async () => {
    await expect(start({ ...sample, NODE_ENV: "production" })).rejects.toThrow(/REDIS_URL[\s\S]*JWT_ACCESS_SECRET[\s\S]*CASHFREE_SECRET[\s\S]*ANTHROPIC_API_KEY/);
  });
});
