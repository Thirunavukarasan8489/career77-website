/** Safe for the browser: no secrets. Replace the fallback once the production domain is confirmed (spec section 15). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://career77.in").replace(/\/$/, "");
export const SITE_NAME = "Career77";

export const SCORE_NOTE = "Scores are learning indicators, not hiring predictions.";

export const NAV_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
] as const;

export const PORTAL_PREFIXES = [
  "dashboard",
  "resume",
  "interviews",
  "reports",
  "roadmap",
  "training",
  "billing",
  "settings",
  "notifications",
  "onboarding",
] as const;

/** Only same-site relative paths may be used as a redirect target. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  for (const ch of next) if (ch.charCodeAt(0) < 32) return fallback;
  try {
    const u = new URL(next, "http://internal.invalid");
    if (u.host !== "internal.invalid" || u.pathname.startsWith("//") || u.pathname.startsWith("/api/")) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
