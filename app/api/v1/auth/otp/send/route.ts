import { NextResponse } from "next/server";
import { CHALLENGE_COOKIE, SECURE_COOKIES } from "@/lib/cookies";
import { sendOtpSchema } from "@/modules/auth/auth.schema";
import { sendOtp } from "@/modules/auth/auth.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "none", body: sendOtpSchema, limit: { key: "otp-ip", max: 10, windowSec: 3600, by: "ip" } }, async ({ req, body }) => {
  const id = await sendOtp(body, req.headers);
  const res = NextResponse.json({ data: { next: "/verify" } });
  res.cookies.set(CHALLENGE_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: SECURE_COOKIES, path: "/", maxAge: 30 * 60 });
  return res;
});
