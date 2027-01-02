import { NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/lib/cookies";
import { clearAuthCookies, getSessionFromRequest, revokeSession } from "@/modules/auth/session";
import { readRefreshToken } from "@/modules/auth/tokens";
import { route } from "@/middleware/request-wrapper";

/** Works with an expired access token too: the signed refresh token also names the session. */
export const POST = route({ auth: "none" }, async ({ req }) => {
  const sid = (await getSessionFromRequest(req))?.sessionId ?? readRefreshToken(req.cookies.get(REFRESH_COOKIE)?.value)?.sessionId;
  if (sid) await revokeSession(sid);
  const res = NextResponse.json({ data: null });
  clearAuthCookies(res);
  return res;
});
