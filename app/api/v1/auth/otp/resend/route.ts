import { CHALLENGE_COOKIE } from "@/lib/cookies";
import { RESEND_COOLDOWN_SEC } from "@/modules/auth/otp";
import { resendOtp } from "@/modules/auth/auth.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "none", limit: { key: "otp-ip", max: 100, windowSec: 3600, by: "ip" } }, async ({ req }) => {
  await resendOtp(req.cookies.get(CHALLENGE_COOKIE)?.value, req.headers);
  return { waitSec: RESEND_COOLDOWN_SEC };
});
