import { NextResponse } from "next/server";
import { CHALLENGE_COOKIE, DEVICE_COOKIE, SECURE_COOKIES } from "@/lib/cookies";
import { sendOtpSchema } from "@/modules/auth/auth.schema";
import { sendOtp } from "@/modules/auth/auth.controller";
import { route } from "@/middleware/request-wrapper";

// A college or a mobile network shares one address. The limits for one email are in limitCodes().
export const POST = route({ auth: "none", body: sendOtpSchema, limit: { key: "otp-ip", max: 100, windowSec: 3600, by: "ip" } }, async ({ req, body }) => {
  const id = await sendOtp(body, req.headers, req.cookies.get(DEVICE_COOKIE)?.value);
  const res = NextResponse.json({ data: { next: "/verify" } });
  res.cookies.set(CHALLENGE_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: SECURE_COOKIES, path: "/", maxAge: 30 * 60 });
  return res;
});
