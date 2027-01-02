"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/api-client";

const LENGTH = 6;
const blank = () => Array.from({ length: LENGTH }, () => "");

export function OtpForm({ to, backHref, channel }: { to: string; backHref: string; channel: "email" | "sms" }) {
  const [digits, setDigits] = useState<string[]>(blank);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useState(60);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const code = digits.join("");

  const counting = wait > 0;
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => setWait((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [counting]);

  async function verify(value: string) {
    if (value.length !== LENGTH) {
      setError("Enter all 6 digits.");
      boxes.current[value.length]?.focus();
      return;
    }
    setPending(true);
    setError("");
    setInfo("");
    try {
      const { next } = await api<{ next: string }>("/auth/otp/verify", { method: "POST", body: { code: value } });
      window.location.assign(next); // a full page load, so the portal starts with its own security policy
    } catch (err) {
      setError(errorText(err));
      setDigits(blank());
      setPending(false);
      boxes.current[0]?.focus();
    }
  }

  /** Typing, paste and one-time-code autofill all end up here. */
  function fill(at: number, text: string) {
    const found = text.replace(/\D/g, "").slice(0, LENGTH - at);
    const next = [...digits];
    if (!found) next[at] = "";
    else for (let i = 0; i < found.length; i++) next[at + i] = found[i] ?? "";
    setDigits(next);
    setError("");
    if (!found) return;
    boxes.current[Math.min(at + found.length, LENGTH - 1)]?.focus();
    if (next.every(Boolean)) void verify(next.join(""));
  }

  function keys(e: KeyboardEvent<HTMLInputElement>, i: number) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      setDigits((d) => d.map((v, n) => (n === i - 1 ? "" : v)));
      boxes.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft") boxes.current[i - 1]?.focus();
    else if (e.key === "ArrowRight") boxes.current[i + 1]?.focus();
  }

  async function resend() {
    setError("");
    setInfo("");
    try {
      const { waitSec } = await api<{ waitSec: number }>("/auth/otp/resend", { method: "POST" });
      setWait(waitSec);
      setDigits(blank());
      setInfo("We sent a new code.");
      boxes.current[0]?.focus();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void verify(code); }} noValidate>
      <p className="text-[16px] leading-6 text-text-var">
        Code sent to <strong className="font-semibold text-text">{to}</strong> ·{" "}
        <Link href={backHref} className="font-semibold text-primary underline-offset-2 hover:underline">{channel === "sms" ? "Edit number or email" : "Edit email"}</Link>
      </p>
      <fieldset className="mt-5" aria-describedby={error ? "otp-error" : undefined}>
        <legend className="mb-2.5 px-0.5 text-[14px] font-semibold leading-5 text-text-soft">6-digit code</legend>
        <div className="grid grid-cols-6 gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { boxes.current[i] = el; }}
              value={d}
              onChange={(e) => fill(i, d && e.target.value.length === 2 ? e.target.value.replace(d, "") : e.target.value)}
              onPaste={(e: ClipboardEvent) => { e.preventDefault(); fill(i, e.clipboardData.getData("text")); }}
              onKeyDown={(e) => keys(e, i)}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              autoFocus={i === 0}
              aria-label={`Digit ${i + 1} of 6`}
              aria-invalid={!!error}
              disabled={pending}
              className="title h-16 w-full min-w-0 rounded-input border-[1.5px] border-outline bg-surface text-center text-[30px] text-text focus:border-primary aria-[invalid=true]:border-error sm:h-[72px] sm:text-[34px]"
            />
          ))}
        </div>
      </fieldset>
      <div aria-live="polite">
        {error && <Notice kind="error" id="otp-error" className="mt-3">{error}</Notice>}
        {info && <Notice kind="success" className="mt-3">{info}</Notice>}
      </div>
      <Button type="submit" size="lg" pending={pending} className="mt-[22px] w-full">{pending ? "Checking…" : "Verify and continue"}</Button>
      <div className="mt-[22px] flex justify-center">
        <Button variant="ink" onClick={resend} disabled={counting}>{counting ? `Resend code in ${wait}s` : "Resend code"}</Button>
      </div>
      <p className="mt-[22px] border-t border-outline pt-5 text-center text-[13px] leading-5 text-text-var">Never share this code. Career77 will never ask for it.</p>
    </form>
  );
}
