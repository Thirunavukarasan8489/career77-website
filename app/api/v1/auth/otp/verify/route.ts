import { NextResponse } from "next/server";
import { CHALLENGE_COOKIE, DEVICE_COOKIE, SECURE_COOKIES } from "@/lib/cookies";
import { verifyOtpSchema } from "@/modules/auth/auth.schema";
import { verifyOtp } from "@/modules/auth/auth.controller";
import { setAuthCookies } from "@/modules/auth/session";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "none", body: verifyOtpSchema, limit: { key: "otp-verify", max: 500, windowSec: 3600, by: "ip" } }, async ({ req, body }) => {
  const { tokens, next, deviceMark } = await verifyOtp(req.cookies.get(CHALLENGE_COOKIE)?.value, body.code, req.headers.get("user-agent") ?? "");
  const res = NextResponse.json({ data: { next } });
  setAuthCookies(res, tokens);
  res.cookies.set(DEVICE_COOKIE, deviceMark, { httpOnly: true, sameSite: "lax", secure: SECURE_COOKIES, path: "/", maxAge: 365 * 24 * 3600 });
  // Written out in full because deleting a __Host- cookie needs the same Secure and Path attributes.
  res.cookies.set(CHALLENGE_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: SECURE_COOKIES, path: "/", maxAge: 0 });
  return res;
});
