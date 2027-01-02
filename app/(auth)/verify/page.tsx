import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authCard, AuthTitle } from "@/components/auth/auth-title";
import { OtpForm } from "@/components/auth/otp-form";
import { CHALLENGE_COOKIE } from "@/lib/cookies";
import { getChallenge, maskIdentifier } from "@/modules/auth/otp";

export const metadata: Metadata = { title: "Enter your code" };
export const instant = false;

export default async function VerifyPage() {
  await connection();
  const challenge = await getChallenge((await cookies()).get(CHALLENGE_COOKIE)?.value);
  if (!challenge) redirect("/login");
  return (
    <>
      <AuthTitle mark={challenge.channel === "sms" ? "phone." : "email."}>Check your</AuthTitle>
      <div className={authCard}>
        <OtpForm to={maskIdentifier(challenge)} backHref={challenge.mode === "login" ? "/login?tab=login" : "/login"} channel={challenge.channel} />
      </div>
    </>
  );
}
