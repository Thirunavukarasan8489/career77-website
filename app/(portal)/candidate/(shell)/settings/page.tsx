import type { Metadata } from "next";
import { PageHead } from "@/components/portal/page-head";
import { DeleteAccount, SignOutButtons } from "@/components/portal/account-actions";
import { ConsentSwitches } from "@/components/portal/consent-switches";
import { ProfileForm } from "@/components/portal/profile-forms";
import { ThemePicker } from "@/components/portal/theme-picker";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requirePage } from "@/modules/auth/session";
import { getConsents } from "@/modules/candidate/candidate-consent";
import { toProfile } from "@/modules/candidate/candidate.controller";
import { ROLES } from "@/modules/skill/target-roles";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { candidateId, candidate } = await requirePage();
  const consents = await getConsents(candidateId);
  const profile = toProfile(candidate);
  const h2 = "title mb-5 text-[23px]";
  return (
    <>
      <PageHead title="Settings">Signed in as {profile.contact}</PageHead>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card as="section" className="rounded-hero p-7"><h2 className={h2}>Your profile</h2><ProfileForm profile={profile} roles={ROLES.map((r) => r.name)} /></Card>
        <div className="grid gap-4">
          <Card as="section" className="rounded-hero p-7"><h2 className={h2}>Your consent choices</h2><ConsentSwitches ai={consents.ai} voice={consents.voice} /></Card>
          <Card as="section" className="rounded-hero p-7"><h2 className={h2}>Appearance</h2><ThemePicker /></Card>
          <Card as="section" className="rounded-hero p-7"><h2 className={h2}>Sessions</h2><SignOutButtons /></Card>
        </div>
        <Card as="section" className="rounded-hero p-7">
          <h2 className={h2}>Your data</h2>
          <p className="mb-5 text-text-var">Download everything we hold about you: profile, resumes, interviews, reports and payments.</p>
          <a href="/api/v1/me/export" download className={buttonClass("outline")}>Download my data</a>
        </Card>
        <Card as="section" className="rounded-hero p-7">
          <h2 className={h2}>Delete account</h2>
          <p className="mb-5 text-text-var">This removes your profile, resumes, interviews and reports, and any credits you have left. Payment records are kept without your name or contact details. It can’t be undone.</p>
          <DeleteAccount />
        </Card>
      </div>
    </>
  );
}
