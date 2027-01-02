import { NextResponse } from "next/server";
import { clearAuthCookies, revokeAllSessions } from "@/modules/auth/session";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "required" }, async ({ session }) => {
  await revokeAllSessions(session.candidateId);
  const res = NextResponse.json({ data: null });
  clearAuthCookies(res);
  return res;
});
