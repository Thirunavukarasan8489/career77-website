"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Notice } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { TextField, Toggle } from "@/components/ui/field";
import { api, ApiError, errorText } from "@/lib/api-client";
import { clientEnv } from "@/lib/env.client";
import { cn } from "@/lib/utils";
import { sendOtpSchema } from "@/modules/auth/auth.schema";
import { Turnstile } from "./turnstile";

const sms = clientEnv.NEXT_PUBLIC_SMS_LOGIN === "on";
type Mode = "signup" | "login";
type Fields = Partial<Record<string, string[]>>;

export function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(params.get("tab") === "login" ? "login" : "signup");
  const [fields, setFields] = useState<Fields>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [round, setRound] = useState(0); // a Turnstile answer works once, so a failed try needs a new one
  const tabs = useRef<Record<Mode, HTMLButtonElement | null>>({ signup: null, login: null });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      mode,
      name: mode === "signup" ? String(fd.get("name") ?? "") : undefined,
      identifier: String(fd.get("identifier") ?? ""),
      aiConsent: fd.get("ai") === "on",
      voiceConsent: fd.get("voice") === "on",
      next: params.get("next") ?? undefined,
      turnstileToken: String(fd.get("cf-turnstile-response") ?? "") || undefined,
    };
    setMessage("");
    const check = sendOtpSchema.safeParse(input);
    if (!check.success) {
      const errors: Fields = {};
      for (const i of check.error.issues) (errors[String(i.path[0])] ??= []).push(i.message);
      setFields(errors);
      const first = errors.name ? "name" : "identifier";
      (e.currentTarget.elements.namedItem(first) as HTMLInputElement | null)?.focus();
      return;
    }
    setFields({});
    setPending(true);
    try {
      await api("/auth/otp/send", { method: "POST", body: input });
      router.push("/verify");
    } catch (err) {
      if (err instanceof ApiError) setFields(err.fields as Fields);
      setMessage(errorText(err));
      setRound((n) => n + 1);
      setPending(false);
    }
  }

  function pick(next: Mode, focus = false) {
    setMode(next);
    setFields({});
    setMessage("");
    if (focus) tabs.current[next]?.focus();
  }

  return (
    <>
      <div
        role="tablist"
        aria-label="Sign up or log in"
        className="grid grid-cols-2 rounded-chip bg-surface p-[5px]"
        onKeyDown={(e) => (e.key === "ArrowLeft" || e.key === "ArrowRight") && pick(mode === "signup" ? "login" : "signup", true)}
      >
        {(["signup", "login"] as const).map((m) => (
          <button
            key={m}
            ref={(el) => { tabs.current[m] = el; }}
            type="button"
            role="tab"
            id={`tab-${m}`}
            aria-selected={mode === m}
            aria-controls="auth-panel"
            tabIndex={mode === m ? 0 : -1}
            onClick={() => pick(m)}
            className={cn("min-h-12 rounded-chip text-[15px]", mode === m ? "bg-muted font-bold text-text" : "font-semibold text-text-var hover:text-text")}
          >
            {m === "signup" ? "Sign up" : "Log in"}
          </button>
        ))}
      </div>
      <form id="auth-panel" role="tabpanel" aria-labelledby={`tab-${mode}`} onSubmit={submit} noValidate className="mt-[22px] grid gap-[22px]">
        {mode === "signup" && <TextField id="name" name="name" label="Full name" placeholder="Your name" autoComplete="name" maxLength={80} error={fields.name?.[0]} />}
        <TextField
          id="identifier"
          name="identifier"
          label={sms ? "Mobile number or email" : "Email"}
          placeholder={sms ? "+91 98xxx xxx10" : "you@example.com"}
          type={sms ? "text" : "email"}
          inputMode={sms ? "text" : "email"}
          autoComplete={sms ? "username" : "email"}
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          error={fields.identifier?.[0]}
        />
        {mode === "signup" && (
          <div className="grid gap-2.5 rounded-input border-[1.5px] border-outline px-4 py-4">
            <Toggle id="ai" name="ai" defaultChecked label="AI processing" hint="Analyse my resume and answers to give feedback." />
            <Toggle id="voice" name="voice" label="Voice recording" hint="Save audio of voice sessions. Off by default." />
          </div>
        )}
        <Turnstile key={round} />
        {message && <Notice kind="error">{message}</Notice>}
        <Button type="submit" size="lg" pending={pending} className="w-full">{pending ? "Sending code…" : "Send verification code"}</Button>
      </form>
      <p className="mt-5 text-center text-[13px] leading-5 text-text-var">
        By continuing you agree to the <Link href="/terms" className="text-primary underline-offset-2 hover:underline">Terms</Link> and{" "}
        <Link href="/privacy-policy" className="text-primary underline-offset-2 hover:underline">Privacy policy</Link>.
      </p>
    </>
  );
}
