"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AI_CONSENT_HINT, VOICE_CONSENT_HINT } from "@/components/auth/consent-hints";
import { Notice } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { TextField, Toggle } from "@/components/ui/field";
import { api, errorText } from "@/lib/api-client";
import { candidatePath } from "@/lib/site";
import { useApiForm } from "@/lib/use-api-form";
import { cn } from "@/lib/utils";
import { ACCOUNT_TYPES, deleteSchema, LEVELS, onboardingSchema, profileSchema } from "@/modules/candidate/candidate.schema";

type Profile = { name: string; contact: string; accountType: string; targetRoleName: string; level: string };
type Errors = ReturnType<typeof useApiForm>["fields"];

export function ChoiceChips({ name, legend, options, value, onChange, error }: { name: string; legend: string; options: readonly { value: string; label: string; disabled?: boolean }[]; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] font-semibold leading-5 text-text-soft">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-11 items-center rounded-chip border-[1.5px] px-4 text-[15px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
              o.disabled ? "cursor-not-allowed border-dashed border-outline text-text-var" : "cursor-pointer",
              !o.disabled && (value === o.value ? "border-teal bg-teal text-on-teal" : "border-outline text-text-soft hover:border-primary"),
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
      {error && <Notice kind="error" className="mt-2 text-[14px]">{error}</Notice>}
    </fieldset>
  );
}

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

export function ConsentToggles({ ai, voice }: { ai: boolean; voice: boolean }) {
  const [state, setState] = useState({ ai_processing: ai, voice_recording: voice });
  const [note, setNote] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [isPending, setIsPending] = useState(false);
  async function change(type: keyof typeof state, isGranted: boolean) {
    setState((s) => ({ ...s, [type]: isGranted }));
    setIsPending(true);
    try {
      await api("/me/consents", { method: "POST", body: { type, isGranted } });
      setNote({ kind: "success", text: "Saved." });
    } catch (err) {
      setState((s) => ({ ...s, [type]: !isGranted }));
      setNote({ kind: "error", text: errorText(err) });
    }
    setIsPending(false);
  }
  return (
    <div className="grid gap-3">
      <Toggle id="c-ai" label="AI processing" hint={AI_CONSENT_HINT} checked={state.ai_processing} disabled={isPending} onChange={(e) => void change("ai_processing", e.target.checked)} />
      <Toggle id="c-voice" label="Voice recording" hint={VOICE_CONSENT_HINT} checked={state.voice_recording} disabled={isPending} onChange={(e) => void change("voice_recording", e.target.checked)} />
      <div aria-live="polite">{note && <Notice kind={note.kind}>{note.text}</Notice>}</div>
    </div>
  );
}

export function LogOutButton({ variant = "ink" }: { variant?: "ink" | "outline" }) {
  const [isPending, setIsPending] = useState(false);
  return (
    <Button
      variant={variant}
      pending={isPending}
      onClick={async () => {
        setIsPending(true);
        await api("/auth/logout", { method: "POST" }).catch(() => undefined);
        window.location.assign("/");
      }}
    >
      Log out
    </Button>
  );
}

export function SignOutButtons() {
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <LogOutButton />
        <Button
          variant="outline"
          pending={isPending}
          onClick={async () => {
            setIsPending(true);
            setError("");
            try {
              await api("/auth/logout-everywhere", { method: "POST" });
              window.location.assign("/login?tab=login");
            } catch (err) {
              setError(errorText(err));
              setIsPending(false);
            }
          }}
        >
          Sign out everywhere
        </Button>
      </div>
      {error && <Notice kind="error" className="mt-3">{error}</Notice>}
    </>
  );
}

export function DeleteAccount() {
  const [isOpen, setIsOpen] = useState(false);
  const form = useApiForm({ path: "/me/delete", schema: deleteSchema, read: (fd) => ({ confirm: String(fd.get("confirm") ?? "") }), onDone: () => window.location.assign("/") });
  if (!isOpen) return <Button variant="outline" onClick={() => setIsOpen(true)}>Delete my account</Button>;
  return (
    <form {...form.handlers} noValidate className="grid gap-4">
      <TextField id="confirm" name="confirm" label="Type DELETE to confirm" autoComplete="off" autoFocus error={form.fields.confirm?.[0] ?? form.message?.text} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" pending={form.isPending}>{form.isPending ? "Deleting…" : "Delete for good"}</Button>
        <Button variant="outline" onClick={() => { form.reset(); setIsOpen(false); }}>Keep my account</Button>
      </div>
    </form>
  );
}
