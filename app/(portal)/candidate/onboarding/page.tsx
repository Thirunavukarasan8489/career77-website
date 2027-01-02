import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authCard, AuthTitle } from "@/components/auth/auth-title";
import { OnboardingForm } from "@/components/portal/profile-forms";
import { Logo } from "@/components/ui/logo";
import { requirePage } from "@/modules/auth/session";
import { getConsents } from "@/modules/candidate/candidate-consent";
import { toProfile } from "@/modules/candidate/candidate.controller";
import { ROLES } from "@/modules/skill/target-roles";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Set up your practice" };

export default async function OnboardingPage() {
  const { candidateId, candidate } = await requirePage({ onboarded: false });
  if (candidate.onboardedAt) redirect(candidatePath("/dashboard"));
  const consents = await getConsents(candidateId);
  return (
    <div className="flex min-h-dvh flex-col items-center px-5 pb-16 pt-[21px]">
      <Logo />
      <main id="main" className="flex w-full flex-col items-center">
        <AuthTitle mark="practice.">Set up your</AuthTitle>
        <div className={authCard}>
          <OnboardingForm profile={toProfile(candidate)} roles={ROLES.map((r) => r.name)} consents={consents} />
        </div>
      </main>
    </div>
  );
}
