"use client";

import { useActionState, useState } from "react";
import { Turnstile } from "@/components/auth/turnstile";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { TextArea, TextField } from "@/components/ui/field";
import { cn } from "@/lib/class-names";
import { sendContact } from "@/modules/support/support.actions";
import { CONTACT_TOPICS } from "@/modules/support/support.schema";

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContact, null);
  const [topic, setTopic] = useState<string>("account");

  if (state?.ok) {
    return (
      <div className="grid min-h-[320px] content-center gap-3">
        <Notice kind="success" className="text-[17px] font-semibold">Message sent. We have your note and will reply by email.</Notice>
        <p className="text-text-var">You can close this page.</p>
      </div>
    );
  }

  const errors = state && !state.ok ? state.fields : undefined;
  const values = state && !state.ok ? state.values : undefined;
  return (
    <form action={action} noValidate>
      <fieldset>
        <legend className="pb-2.5 text-[15px] font-semibold leading-6">What&apos;s it about?</legend>
        <div className="flex flex-wrap gap-2">
          {CONTACT_TOPICS.map((t) => (
            <label
              key={t.value}
              className={cn(
                "flex min-h-[46px] cursor-pointer items-center rounded-chip px-[18px] text-[15px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
                topic === t.value ? "bg-teal text-on-teal" : "bg-ink text-on-ink hover:bg-ink-raised",
              )}
            >
              <input type="radio" name="topic" value={t.value} checked={topic === t.value} onChange={() => setTopic(t.value)} className="sr-only" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 grid gap-x-3.5 gap-y-6 sm:grid-cols-2">
        <TextField id="name" name="name" label="Name" placeholder="Your name" autoComplete="name" maxLength={80} required defaultValue={values?.name} error={errors?.name?.[0]} />
        <TextField id="email" name="email" type="email" inputMode="email" label="Email" placeholder="you@example.com" autoComplete="email" maxLength={254} required defaultValue={values?.email} error={errors?.email?.[0]} />
        <TextArea id="message" name="message" label="Message" placeholder="Tell us what's going on…" rows={5} maxLength={4000} required defaultValue={values?.message} error={errors?.message?.[0]} wrapClass="sm:col-span-2" className="min-h-[152px]" />
      </div>
      <p className="mt-5 text-[14px] leading-6 text-text-var">Please don&apos;t share passwords, OTPs or card details.</p>
      <Turnstile className="mt-4" />
      {state && !state.ok && state.message && <Notice kind="error" className="mt-4">{state.message}</Notice>}
      <Button type="submit" size="lg" pending={pending} className="mt-5 min-w-[200px]">
        {pending ? "Sending…" : <>Send message <span aria-hidden="true">→</span></>}
      </Button>
    </form>
  );
}
