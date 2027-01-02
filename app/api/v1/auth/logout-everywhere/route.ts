import { NextResponse } from "next/server";
import { clearAuthCookies, revokeAllSessions } from "@/modules/auth/session";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required" }, async ({ session }) => {
  await revokeAllSessions(session.candidateId);
  const res = NextResponse.json({ data: null });
  clearAuthCookies(res);
  return res;
});
