"use client";

import { useEffect, useRef } from "react";
import { clientEnv } from "@/lib/env.client";

type Widget = { render(el: HTMLElement, o: Record<string, unknown>): string; remove(id: string): void };
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<Widget> | null = null;
function load(): Promise<Widget> {
  return (loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve((window as unknown as { turnstile: Widget }).turnstile);
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.append(s);
  }));
}

/** Adds a hidden `cf-turnstile-response` field to the form around it. Shows nothing when no site key is set. */
export function Turnstile({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const siteKey = clientEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    const el = ref.current;
    if (!siteKey || !el) return;
    let id: string | undefined;
    let gone = false;
    load().then((t) => { if (!gone) id = t.render(el, { sitekey: siteKey, theme: document.documentElement.dataset.theme }); }, () => undefined);
    return () => {
      gone = true;
      if (id) void load().then((t) => t.remove(id as string));
    };
  }, [siteKey]);
  return siteKey ? <div ref={ref} className={className} /> : null;
}
