"use client";

import { useActionState, useState, useTransition } from "react";
import { Notice } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { TextField, Toggle } from "@/components/ui/field";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";
import { consentAction, deleteAccountAction, onboardingAction, profileAction, signOutEverywhereAction } from "@/modules/candidate/candidate.actions";
import { LEVELS } from "@/modules/candidate/candidate.schema";
import { api } from "@/lib/api-client";

type Profile = { name: string; contact: string; targetRole: string; level: string };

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

function ProfileFields({ profile, roles, state }: { profile: Profile; roles: string[]; state: ActionState }) {
  const v = state && !state.ok ? state.values : undefined;
  const errors = state && !state.ok ? state.fields : undefined;
  const [level, setLevel] = useState(profile.level);
  return (
    <>
      <TextField id="name" name="name" label="Full name" autoComplete="name" maxLength={80} defaultValue={v?.name ?? (profile.name === "Candidate" ? "" : profile.name)} error={errors?.name?.[0]} />
      <TextField id="targetRole" name="targetRole" label="Role you’re preparing for" list="roles" placeholder="Frontend Developer" maxLength={60} autoComplete="off" defaultValue={v?.targetRole ?? profile.targetRole} error={errors?.targetRole?.[0]} />
      <datalist id="roles">{roles.map((r) => <option key={r} value={r} />)}</datalist>
      <ChoiceChips name="level" legend="Your level" options={LEVELS} value={level} onChange={setLevel} error={errors?.level?.[0]} />
    </>
  );
}

export function OnboardingForm({ profile, roles, consents }: { profile: Profile; roles: string[]; consents: { ai: boolean; voice: boolean } }) {
  const [state, action, pending] = useActionState(onboardingAction, null);
  return (
    <form action={action} noValidate className="grid gap-[22px]">
      <ProfileFields profile={profile} roles={roles} state={state} />
      <div className="grid gap-2.5 rounded-input border-[1.5px] border-outline p-4">
        <Toggle id="ai" name="ai" defaultChecked={consents.ai} label="AI processing" hint="Analyse my resume and answers to give feedback." />
        <Toggle id="voice" name="voice" defaultChecked={consents.voice} label="Voice recording" hint="Save audio of voice sessions. Off by default." />
      </div>
      {state && !state.ok && state.message && <Notice kind="error">{state.message}</Notice>}
      <Button type="submit" size="lg" pending={pending} className="w-full">{pending ? "Saving…" : "Continue to my resume"}</Button>
    </form>
  );
}

export function ProfileForm({ profile, roles }: { profile: Profile; roles: string[] }) {
  const [state, action, pending] = useActionState(profileAction, null);
  return (
    <form action={action} noValidate className="grid gap-[22px]">
      <ProfileFields profile={profile} roles={roles} state={state} />
      <div aria-live="polite">{state?.message && <Notice kind={state.ok ? "success" : "error"}>{state.message}</Notice>}</div>
      <Button type="submit" pending={pending} className="w-fit">{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}

export function ConsentToggles({ ai, voice }: { ai: boolean; voice: boolean }) {
  const [state, setState] = useState({ ai_processing: ai, voice_recording: voice });
  const [note, setNote] = useState<ActionState>(null);
  const [pending, start] = useTransition();
  const change = (kind: keyof typeof state, granted: boolean) =>
    start(async () => {
      setState((s) => ({ ...s, [kind]: granted }));
      const res = await consentAction(kind, granted);
      setNote(res);
      if (!res?.ok) setState((s) => ({ ...s, [kind]: !granted }));
    });
  return (
    <div className="grid gap-3">
      <Toggle id="c-ai" label="AI processing" hint="Analyse my resume and answers to give feedback. Interviews and resume reviews need this." checked={state.ai_processing} disabled={pending} onChange={(e) => change("ai_processing", e.target.checked)} />
      <Toggle id="c-voice" label="Voice recording" hint="Save audio of voice sessions. Off by default." checked={state.voice_recording} disabled={pending} onChange={(e) => change("voice_recording", e.target.checked)} />
      <div aria-live="polite">{note?.message && <Notice kind={note.ok ? "success" : "error"}>{note.message}</Notice>}</div>
    </div>
  );
}

export function SignOutButtons() {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="ink"
        pending={pending}
        onClick={() => start(async () => {
          await api("/auth/logout", { method: "POST" }).catch(() => undefined);
          window.location.assign("/");
        })}
      >
        Log out
      </Button>
      <Button variant="outline" pending={pending} onClick={() => start(() => signOutEverywhereAction())}>Sign out everywhere</Button>
    </div>
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Delete my account</Button>;
  return (
    <form action={action} noValidate className="grid gap-4">
      <TextField id="confirm" name="confirm" label="Type DELETE to confirm" autoComplete="off" autoFocus error={state && !state.ok ? (state.fields?.confirm?.[0] ?? state.message) : undefined} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" pending={pending}>{pending ? "Deleting…" : "Delete for good"}</Button>
        <Button variant="outline" onClick={() => setOpen(false)}>Keep my account</Button>
      </div>
    </form>
  );
}
