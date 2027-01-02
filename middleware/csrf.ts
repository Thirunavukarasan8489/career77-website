import "server-only";
import type { NextRequest } from "next/server";
import { CSRF_COOKIE } from "@/lib/cookies";
import { env } from "@/config/env";
import { AppError } from "@/utils/errors";
import { hmac, randomToken, safeEqual } from "@/utils/ids";

/** A random value plus our signature, so a cookie planted from another subdomain is rejected. */
export function newCsrfToken(): string {
  const value = randomToken(18);
  return `${value}.${hmac(env.CSRF_SECRET, value)}`;
}

export function isValidCsrfToken(token: string | undefined): token is string {
  const [value, sig, extra] = (token ?? "").split(".");
  return Boolean(value && sig && extra === undefined && safeEqual(sig, hmac(env.CSRF_SECRET, value)));
}

/** Origin check plus double-submit token, for every write to /api/v1. */
export function verifyCsrf(req: NextRequest): void {
  const denied = new AppError(403, "CSRF", "Please refresh the page and try again.");
  if (req.headers.get("origin") !== new URL(env.SITE_URL).origin) throw denied;
  const cookie = req.cookies.get(CSRF_COOKIE)?.value;
  const header = req.headers.get("x-csrf-token") ?? "";
  if (!isValidCsrfToken(cookie) || !safeEqual(cookie, header)) throw denied;
}
