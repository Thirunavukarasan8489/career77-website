import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/config/env";
import { THEME_SCRIPT } from "@/lib/theme-script";

const themeHash = `'sha256-${createHash("sha256").update(THEME_SCRIPT).digest("base64")}'`;

function storageOrigin(): string {
  if (env.S3_ENDPOINT) return new URL(env.S3_ENDPOINT).origin;
  return env.S3_RESUME_BUCKET ? `https://${env.S3_RESUME_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com` : "";
}

/**
 * Signed-in pages are rendered per request, so they get a nonce. Public pages are static HTML, which cannot carry
 * one, so inline scripts are allowed there. Those pages show no user content.
 */
export function buildCsp(nonce: string | null): string {
  const dev = process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'";
  const script = nonce
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${themeHash}${dev}`
    : `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://sdk.cashfree.com${dev}`;
  return [
    "default-src 'self'",
    script,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // The same on every page: moving between pages in the browser keeps the policy of the page loaded first.
    `connect-src 'self' ${storageOrigin()} https://*.cashfree.com`.replace(/ {2,}/g, " "),
    "media-src 'self' blob:",
    "frame-src https://challenges.cloudflare.com https://*.cashfree.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://*.cashfree.com",
    "frame-ancestors 'none'",
    ...(env.SITE_URL.startsWith("https:") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
