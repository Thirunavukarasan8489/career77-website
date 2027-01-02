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

/** The candidate portal lives under this address. Write it nowhere else. */
const CANDIDATE_ROOT = "/candidate";

/** Every link to a portal page goes through here. Example: candidatePath("/reports") gives "/candidate/reports". */
export const candidatePath = (path: `/${string}` | "" = "") => `${CANDIDATE_ROOT}${path}`;

export const isCandidatePath = (pathname: string) => pathname === CANDIDATE_ROOT || pathname.startsWith(`${CANDIDATE_ROOT}/`);

/** Where to go after sign-in. Only pages of the portal are allowed, never another site or an API address. */
export function safeNext(next: string | null | undefined, fallback = candidatePath("/dashboard")): string {
  if (!next || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  for (const ch of next) if (ch.charCodeAt(0) < 32) return fallback;
  try {
    const u = new URL(next, "http://internal.invalid");
    if (u.host !== "internal.invalid" || !isCandidatePath(u.pathname)) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
