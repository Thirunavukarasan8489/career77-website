import { NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/lib/cookies";
import { clearAuthCookies, getSessionFromRequest, revokeSession } from "@/server/auth/session";
import { readRefreshToken } from "@/server/auth/tokens";
import { route } from "@/server/shared/route";

/** Works with an expired access token too: the signed refresh token also names the session. */
export const POST = route({ auth: "none" }, async ({ req }) => {
  const sid = (await getSessionFromRequest(req))?.sessionId ?? readRefreshToken(req.cookies.get(REFRESH_COOKIE)?.value)?.sessionId;
  if (sid) await revokeSession(sid);
  const res = NextResponse.json({ data: null });
  clearAuthCookies(res);
  return res;
});
