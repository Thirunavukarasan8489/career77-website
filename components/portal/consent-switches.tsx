"use client";

import { useState } from "react";
import { AI_CONSENT_HINT, VOICE_CONSENT_HINT } from "@/components/auth/consent-hints";
import { Toggle } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { api, errorText } from "@/lib/api-client";

export function ConsentSwitches({ ai, voice }: { ai: boolean; voice: boolean }) {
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
