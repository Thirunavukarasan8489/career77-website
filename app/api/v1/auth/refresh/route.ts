import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_COOKIE } from "@/lib/cookies";
import { safeNext } from "@/lib/site";
import { clearAuthCookies, rotateSession, setAuthCookies, siteUrl } from "@/modules/auth/session";
import { readRefreshToken } from "@/modules/auth/tokens";
import { AppError } from "@/utils/errors";
import { limitRequests } from "@/middleware/rate-limit";
import { apiRoute } from "@/middleware/api-route";

async function rotate(req: NextRequest) {
  const token = req.cookies.get(REFRESH_COOKIE)?.value;
  const parsed = readRefreshToken(token);
  if (!parsed) return null;
  await limitRequests("refresh", parsed.sessionId, 30, 3600);
  return rotateSession(token);
}

/** Page loads come here when the short-lived access cookie has run out. */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const tokens = await rotate(req).catch((err) => {
    if (err instanceof AppError) return null; // too many refreshes: sign in again
    throw err;
  });
  const res = NextResponse.redirect(tokens ? siteUrl(next) : siteUrl(`/login?tab=login&next=${encodeURIComponent(next)}`), 303);
  if (tokens) setAuthCookies(res, tokens);
  else clearAuthCookies(res); // without this the sign-in page would send the visitor back here
  res.headers.set("cache-control", "no-store");
  return res;
}

export const POST = apiRoute({ auth: "none" }, async ({ req }) => {
  const tokens = await rotate(req);
  if (!tokens) {
    const res = NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please sign in again." } }, { status: 401 });
    clearAuthCookies(res);
    return res;
  }
  const res = NextResponse.json({ data: null });
  setAuthCookies(res, tokens);
  return res;
});
