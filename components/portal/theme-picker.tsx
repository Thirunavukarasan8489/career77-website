"use client";

import { useSyncExternalStore } from "react";
import { THEME_COOKIE } from "@/lib/cookies";
import type { ThemeChoice } from "@/lib/theme-script";
import { ChoiceChips } from "@/components/ui/choice-chips";

const EVENT = "theme-change";
const read = (): ThemeChoice => (document.cookie.match(/(?:^|; )theme=(light|dark)/)?.[1] as ThemeChoice | undefined) ?? "system";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

function apply(choice: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = choice === "system" ? `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}` : `${THEME_COOKIE}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  document.documentElement.dataset.theme = choice === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
  window.dispatchEvent(new Event(EVENT));
}

export function ThemePicker() {
  const value = useSyncExternalStore(subscribe, read, () => "system");
  return <ChoiceChips name="theme" legend="Theme" value={value} onChange={apply} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "Match device" }]} />;
}
