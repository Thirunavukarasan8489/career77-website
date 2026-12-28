import "server-only";
import { env } from "@/lib/env";
import { AppError } from "@/server/shared/errors";

/** Without a secret (development only) the check is skipped. Production cannot start without one. */
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<void> {
  if (!env.TURNSTILE_SECRET) return;
  const failed = new AppError(400, "CAPTCHA", "Please complete the security check and try again.");
  if (!token) throw failed;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  if (ip !== "direct") body.set("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(5000) }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as { success?: boolean } | null;
  if (!data?.success) throw failed;
}
