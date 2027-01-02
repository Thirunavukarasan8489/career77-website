"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { CheckIcon, MicIcon, MicOffIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { api, apiRaw, errorText } from "@/lib/api-client";
import { readEvents } from "@/lib/read-events";
import { cn } from "@/lib/class-names";
import type { InterviewView } from "@/modules/interview/interview.controller";
import { candidatePath } from "@/lib/site";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const pill = "flex min-h-11 items-center rounded-chip px-4 text-[14px] leading-5";

/** Keeps the phone screen on while the interview is running, where the browser supports it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }, () => undefined);
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, [on]);
}

export function LiveInterview({ initial }: { initial: InterviewView }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [left, setLeft] = useState(initial.remainingSec);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"transcript" | "end" | null>(null);
  /** An answer whose next question never arrived. Sending it again is safe: the server knows the turn. */
  const [unfinished, setUnfinished] = useState<{ turnId: string; answer: string } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const live = view.status === "live";
  const voice = view.mode === "voice";
  const thinking = busy && !streaming;
  useWakeLock(live && !view.paused);

  const show = useCallback((v: InterviewView) => {
    setView(v);
    setLeft(v.remainingSec);
    if (v.reportId) router.push(candidatePath(`/reports/${v.reportId}`));
    else if (v.status === "cancelled" || v.status === "failed") router.push(candidatePath("/interviews"));
  }, [router]);

  const end = useCallback(async () => {
    setSheet(null);
    setBusy(true);
    setError("");
    try {
      await api(`/interviews/${view.id}/end`, { method: "POST" });
      show(await api<InterviewView>(`/interviews/${view.id}`));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }, [show, view.id]);

  const send = useCallback(async (turn: { turnId: string; answer: string }) => {
    setUnfinished(turn);
    setBusy(true);
    setError("");
    let finished = false;
    try {
      const res = await apiRaw(`/interviews/${view.id}/turn`, { method: "POST", body: { ...turn, spoken: voice } });
      setDraft("");
      let text = "";
      for await (const e of readEvents(res)) {
        if (e.event === "delta") setStreaming((text += (e.data as { text: string }).text));
        else if (e.event === "replace") setStreaming((text = (e.data as { text: string }).text));
        else if (e.event === "state") {
          finished = true;
          setUnfinished(null);
          show(e.data as InterviewView);
        } else if (e.event === "error") throw new Error((e.data as { message: string }).message);
      }
      if (!finished) throw new Error("The connection dropped. Your answer is saved. Try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : errorText(err));
    } finally {
      setStreaming(null);
      setBusy(false);
      box.current?.focus();
    }
  }, [show, view.id, voice]);

  // The server owns the clock. This one only counts down between its answers.
  useEffect(() => {
    if (!live || view.paused) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [live, view.paused]);

  const timeUp = useRef(false);
  useEffect(() => {
    if (left > 0 || !live || view.paused || busy || timeUp.current) return;
    timeUp.current = true;
    // What has been written so far still counts.
    const t = setTimeout(() => (draft.trim() && view.turnId ? void send({ turnId: view.turnId, answer: draft.trim() }) : void end()), 0);
    return () => clearTimeout(t);
  }, [busy, draft, end, left, live, send, view.paused, view.turnId]);

  // After the last answer the worker writes the report.
  useEffect(() => {
    if (view.status !== "processing") return;
    const t = setInterval(() => void api<InterviewView>(`/interviews/${view.id}`).then(show, () => undefined), 2000);
    return () => clearInterval(t);
  }, [show, view.id, view.status]);

  async function control(action: "pause" | "resume" | "to_text") {
    setBusy(true);
    setError("");
    try {
      show(await api<InterviewView>(`/interviews/${view.id}/control`, { method: "POST", body: { action } }));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (view.status === "processing") {
    return (
      <main id="main" className="grid min-h-dvh place-items-center px-5">
        <div role="status" className="max-w-[520px] text-center">
          <Orb busy />
          <h1 className="display mt-10 text-[clamp(38px,5vw,60px)] leading-none">Writing your report</h1>
          <p className="mt-4 text-[17px] text-text-var">Good work. This takes about a minute. You can leave this page, and we’ll notify you when it’s ready.</p>
        </div>
      </main>
    );
  }

  const question = streaming ?? view.question;
  const answered = view.transcript.length;
  const canSend = !!view.turnId && !busy && !view.paused && draft.trim().length > 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend && view.turnId) void send({ turnId: view.turnId, answer: draft.trim() });
  };
  const status = view.paused ? "paused" : thinking ? "thinking" : streaming ? "asking" : voice ? (muted ? "you’re muted" : "listening") : "waiting for your answer";

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col px-4 pb-[calc(136px+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setSheet("end")} className={cn(pill, "bg-card font-semibold text-text-soft shadow-card hover:text-primary")}>
          <span aria-hidden="true" className="mr-1">←</span><span className="sr-only">Leave: </span>{view.role} · {voice ? "Voice" : "Text"}
        </button>
        <div className="flex flex-wrap gap-2">
          <p className={cn(pill, "bg-card shadow-card")}><span className="sr-only">Round </span><span aria-hidden="true" className="mr-1">Round</span><strong>{view.currentRound + 1}</strong>&nbsp;/ {view.rounds.length}</p>
          <p role="timer" className={cn(pill, "bg-card shadow-card", left <= 120 && "text-error")}><strong className="tabular-nums">{clock(left)}</strong>&nbsp;left</p>
          {voice && <p className={cn(pill, "gap-2 border-[1.5px] border-outline text-text-soft max-sm:hidden")}><span aria-hidden="true" className={cn("size-2 rounded-full", view.recording ? "bg-error" : "bg-text-var")} />Recording {view.recording ? "on" : "off"} · consent</p>}
        </div>
      </header>

      <div role="img" aria-label={`Round ${view.currentRound + 1} of ${view.rounds.length}: ${view.rounds[view.currentRound]?.label}`} className="mt-4 flex gap-1.5 lg:hidden">
        {view.rounds.map((r, i) => <span key={r.key} className={cn("h-1.5 flex-1 rounded-chip", i < view.currentRound ? "bg-teal" : i === view.currentRound ? "bg-primary" : "bg-muted")} />)}
      </div>

      <div className="mt-4 grid flex-1 gap-5 sm:mt-5 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Rounds" className="hidden rounded-panel bg-card p-5 shadow-card lg:block">
          <ol className="grid gap-1">
            {view.rounds.map((r, i) => {
              const done = i < view.currentRound;
              const now = i === view.currentRound;
              return (
                <li key={r.key} aria-current={now ? "step" : undefined} className={cn("flex min-h-12 items-center gap-3 rounded-input px-2 text-[15px]", now ? "bg-surface font-bold text-text" : done ? "font-medium text-text" : "font-medium text-text-var")}>
                  <span aria-hidden="true" className={cn("grid size-7 place-items-center rounded-full text-[13px] font-bold", done ? "bg-teal text-on-teal" : now ? "bg-panel text-on-panel" : "bg-muted text-text")}>{done ? <CheckIcon size={14} /> : i + 1}</span>
                  {r.label}{done && <span className="sr-only">, done</span>}
                </li>
              );
            })}
          </ol>
        </nav>

        <main id="main" className="flex flex-col items-center rounded-hero border-[1.5px] border-outline bg-card px-5 py-7 sm:px-8 sm:py-10">
          {voice && <Orb busy={!view.paused && !muted} />}
          <p aria-live="polite" className={cn("text-center text-[15px] font-semibold leading-6 text-primary", voice && "mt-8 sm:mt-10")}>Asha, your interviewer · {status}</p>
          <h1 className={cn("display mt-5 max-w-[22ch] text-balance text-center leading-[1.05] tracking-[-0.03em]", question.length > 140 ? "max-w-[34ch] text-[clamp(22px,2.4vw,34px)]" : "text-[clamp(28px,3.5vw,50px)]")} aria-live="polite" aria-busy={busy}>
            {thinking ? <span className="text-text-var">…</span> : `“${question}”`}
          </h1>
          <form onSubmit={submit} className="mt-7 w-full max-w-[820px]">
            <div className="flex gap-4 rounded-card bg-card p-4 shadow-card sm:p-5 dark:bg-surface">
              {voice && <span className="h-fit rounded-md bg-panel px-2 py-1 text-[12px] font-extrabold leading-5 text-on-panel"><span aria-hidden="true">CC</span><span className="sr-only">Captions</span></span>}
              <label className="flex-1">
                <span className="mb-1 block text-[14px] font-semibold text-text-var">{voice ? "You (voice preview: type what you would say)" : "Your answer"}</span>
                <textarea
                  ref={box}
                  rows={4}
                  maxLength={6000}
                  value={draft}
                  disabled={view.paused || busy || !view.turnId || (voice && muted)}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(e); }}
                  placeholder={view.paused ? "Paused" : "Say what you did, why, and what changed."}
                  className="block min-h-[112px] w-full resize-y bg-transparent text-[18px] leading-7 text-text outline-none placeholder:text-text-var"
                />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => setSheet("transcript")} className="min-h-11 text-[15px] font-semibold text-primary hover:underline">Transcript ({answered})</button>
              <Button type="submit" size="lg" disabled={!canSend}>{busy ? "Sending…" : "Send answer"}</Button>
            </div>
          </form>
          {error && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Notice kind="error">{error}</Notice>
              {unfinished && !busy && <Button variant="outline" onClick={() => void send(unfinished)}>Try again</Button>}
            </div>
          )}
        </main>
      </div>

      <div role="group" aria-label="Interview controls" className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap justify-center gap-2 border-t border-outline bg-card px-2 pb-[calc(8px+env(safe-area-inset-bottom))] pt-2 sm:inset-x-auto sm:flex-nowrap sm:bottom-5 sm:left-1/2 sm:-translate-x-1/2 sm:rounded-chip sm:border-0 sm:p-2 sm:shadow-lift">
        {voice && (
          <DockButton onClick={() => setMuted((m) => !m)} pressed={muted} className="bg-panel text-on-panel" label={muted ? "Unmute" : "Mute"}>
            {muted ? <MicOffIcon size={20} /> : <MicIcon size={20} />}
          </DockButton>
        )}
        <DockButton onClick={() => void control(view.paused ? "resume" : "pause")} disabled={busy} className="bg-surface text-text-soft" label={view.paused ? "Resume" : "Pause"} />
        {voice && <DockButton onClick={() => void control("to_text")} disabled={busy} className="bg-surface text-text-soft" label="Switch to text" />}
        <DockButton onClick={() => setSheet("end")} disabled={busy} className="bg-error font-bold text-on-error" label="End interview" />
      </div>

      <Sheet open={sheet === "transcript"} onClose={() => setSheet(null)} title="Transcript">
        {answered === 0 ? <p className="text-text-var">Your answers appear here as you go.</p> : (
          <ol className="grid gap-5">
            {view.transcript.map((t, i) => (
              <li key={i}>
                <p className="font-semibold">{t.question}</p>
                <p className="mt-1 whitespace-pre-wrap text-text-var">{t.answer}</p>
              </li>
            ))}
          </ol>
        )}
      </Sheet>
      <Sheet open={sheet === "end"} onClose={() => setSheet(null)} title="End this interview?">
        <p className="text-text-var">{answered ? "We’ll write a report from the answers you’ve given so far." : "You haven’t answered yet, so there’s no report and your credits come back."}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="danger" size="lg" onClick={() => void end()}>End interview</Button>
          <Button variant="outline" size="lg" onClick={() => setSheet(null)}>Keep going</Button>
        </div>
      </Sheet>
    </div>
  );
}

function DockButton({ label, children, className, pressed, ...rest }: { label: string; children?: React.ReactNode; className: string; pressed?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={pressed} className={cn("flex min-h-12 flex-[1_0_40%] items-center justify-center gap-2.5 whitespace-nowrap rounded-chip px-3 text-[14px] font-semibold disabled:opacity-60 sm:min-h-[60px] sm:flex-none sm:px-6 sm:text-[15px]", className)} {...rest}>
      {children}
      {label}
    </button>
  );
}

function Orb({ busy }: { busy: boolean }) {
  return (
    <div aria-hidden="true" className={cn("mx-auto grid size-[160px] place-items-center rounded-full bg-teal sm:size-[176px] sm:shadow-[0_0_0_46px_var(--muted)] sm:[margin-block:46px_10px]", busy && "animate-orb")}>
      <div className="size-[126px] rounded-full bg-panel sm:size-[138px]" />
    </div>
  );
}
