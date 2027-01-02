"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AI_CONSENT_HINT, VOICE_CONSENT_HINT } from "@/components/auth/consent-hints";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { TextField, Toggle } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { candidatePath } from "@/lib/site";
import { useApiForm } from "@/lib/use-api-form";
import { ACCOUNT_TYPES, LEVELS, onboardingSchema, profileSchema } from "@/modules/candidate/candidate.schema";

type Profile = { name: string; contact: string; accountType: string; targetRoleName: string; level: string };
type Errors = ReturnType<typeof useApiForm>["fields"];

const readProfile = (form: FormData) => ({
  name: String(form.get("name") ?? ""),
  accountType: String(form.get("accountType") ?? ""),
  targetRoleName: String(form.get("targetRoleName") ?? ""),
  level: String(form.get("level") ?? ""),
});

function ProfileFields({ profile, roles, errors }: { profile: Profile; roles: string[]; errors: Errors }) {
  const [accountType, setAccountType] = useState(profile.accountType);
  const [level, setLevel] = useState(profile.level);
  return (
    <>
      <TextField id="name" name="name" label="Full name" autoComplete="name" maxLength={80} defaultValue={profile.name === "Candidate" ? "" : profile.name} error={errors.name?.[0]} />
      <ChoiceChips name="accountType" legend="Are you a student or a professional?" options={ACCOUNT_TYPES} value={accountType} onChange={setAccountType} error={errors.accountType?.[0]} />
      <TextField id="targetRoleName" name="targetRoleName" label="Role you’re preparing for" list="roles" placeholder="Frontend Developer" maxLength={60} autoComplete="off" defaultValue={profile.targetRoleName} error={errors.targetRoleName?.[0]} />
      <datalist id="roles">{roles.map((r) => <option key={r} value={r} />)}</datalist>
      <ChoiceChips name="level" legend="Your level" options={LEVELS} value={level} onChange={setLevel} error={errors.level?.[0]} />
    </>
  );
}

export function OnboardingForm({ profile, roles, consents }: { profile: Profile; roles: string[]; consents: { ai: boolean; voice: boolean } }) {
  const router = useRouter();
  const form = useApiForm({
    path: "/me/onboarding",
    schema: onboardingSchema,
    read: (fd) => ({ ...readProfile(fd), ai: fd.get("ai") === "on", voice: fd.get("voice") === "on" }),
    onDone: () => router.push(candidatePath("/resume")),
  });
  return (
    <form {...form.handlers} noValidate className="grid gap-[22px]">
      <ProfileFields profile={profile} roles={roles} errors={form.fields} />
      <div className="grid gap-2.5 rounded-input border-[1.5px] border-outline p-4">
        <Toggle id="ai" name="ai" defaultChecked={consents.ai} label="AI processing" hint={AI_CONSENT_HINT} />
        <Toggle id="voice" name="voice" defaultChecked={consents.voice} label="Voice recording" hint={VOICE_CONSENT_HINT} />
      </div>
      {form.message && <Notice kind={form.message.kind}>{form.message.text}</Notice>}
      <Button type="submit" size="lg" pending={form.isPending} className="w-full">{form.isPending ? "Saving…" : "Continue to my resume"}</Button>
    </form>
  );
}

export function ProfileForm({ profile, roles }: { profile: Profile; roles: string[] }) {
  const router = useRouter();
  const form = useApiForm({ path: "/me", method: "PATCH", schema: profileSchema, read: readProfile, doneMessage: "Saved.", onDone: () => router.refresh() });
  return (
    <form {...form.handlers} noValidate className="grid gap-[22px]">
      <ProfileFields profile={profile} roles={roles} errors={form.fields} />
      <div aria-live="polite">{form.message && <Notice kind={form.message.kind}>{form.message.text}</Notice>}</div>
      <Button type="submit" pending={form.isPending} className="w-fit">{form.isPending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}
