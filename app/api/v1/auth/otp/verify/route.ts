import { NextResponse } from "next/server";
import { CHALLENGE_COOKIE, SECURE_COOKIES } from "@/lib/cookies";
import { verifyOtpSchema } from "@/server/auth/schemas";
import { verifyOtp } from "@/server/auth/service";
import { setAuthCookies } from "@/server/auth/session";
import { route } from "@/server/shared/route";

export const POST = route({ auth: "none", body: verifyOtpSchema, limit: { key: "otp-verify", max: 60, windowSec: 3600, by: "ip" } }, async ({ req, body }) => {
  const { tokens, next } = await verifyOtp(req.cookies.get(CHALLENGE_COOKIE)?.value, body.code, req.headers.get("user-agent") ?? "");
  const res = NextResponse.json({ data: { next } });
  setAuthCookies(res, tokens);
  // Written out in full because deleting a __Host- cookie needs the same Secure and Path attributes.
  res.cookies.set(CHALLENGE_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: SECURE_COOKIES, path: "/", maxAge: 0 });
  return res;
});
