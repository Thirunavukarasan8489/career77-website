"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { api, errorText } from "@/lib/api-client";
import { formatNumber } from "@/lib/format";
import { LEVELS } from "@/modules/candidate/candidate.schema";
import { candidatePath } from "@/lib/site";

type Mode = "text" | "voice";
type SessionType = "full" | "hr";
type Props = {
  roles: string[]; role: string; level: string; mode: Mode; isVoiceOpen: boolean;
  /** The most an interview can cost. Null means that it isn't open. */
  costs: Record<Mode, Record<SessionType, number | null>>; credits: number; aiConsent: boolean; resumeNumber: number | null;
};

export function StartInterview(p: Props) {
  const [role, setRole] = useState(p.role);
  const [level, setLevel] = useState(p.level);
  const [mode, setMode] = useState<Mode>(p.mode);
  const [type, setType] = useState<SessionType>("full");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // One key per attempt: pressing twice, or retrying after a lost reply, cannot start or charge for two interviews.
  const attempt = useRef<{ key: string; body: string } | null>(null);
  const cost = p.costs[mode][type];
  const short = cost !== null && p.credits < cost;

  async function start(e: FormEvent) {
    e.preventDefault();
    if (role.trim().length < 2) return setError("Choose a role.");
    const body = { role: role.trim(), level, mode, type };
    const same = JSON.stringify(body);
    if (attempt.current?.body !== same) attempt.current = { key: crypto.randomUUID(), body: same };
    setPending(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("/interviews", { method: "POST", body, idempotencyKey: attempt.current.key });
      window.location.assign(candidatePath(`/interviews/${id}/live`));
    } catch (err) {
      setError(errorText(err));
      setPending(false);
    }
  }

  return (
    <form onSubmit={start} noValidate className="grid items-start gap-4 lg:grid-cols-[1fr_377px]">
      <Card className="grid gap-7 rounded-hero p-6 sm:p-9">
        <TextField id="role" label="Role" list="roles" maxLength={60} autoComplete="off" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Frontend Developer" />
        <datalist id="roles">{p.roles.map((r) => <option key={r} value={r} />)}</datalist>
        <ChoiceChips name="level" legend="Level" options={LEVELS} value={level} onChange={setLevel} />
        <ChoiceChips name="type" legend="Session" value={type} onChange={(v) => setType(v as SessionType)} options={[{ value: "full", label: "Full interview · 6 rounds · 30 min" }, { value: "hr", label: "HR practice · 2 rounds · 12 min" }]} />
        <ChoiceChips name="mode" legend="How you answer" value={mode} onChange={(v) => setMode(v as Mode)} options={[{ value: "text", label: "Text" }, { value: "voice", label: p.isVoiceOpen ? "Voice" : "Voice · coming soon", disabled: !p.isVoiceOpen }]} />
      </Card>
      <Card tone="ink" as="aside" className="rounded-hero p-7">
        <h2 className="title text-[23px]">Before you start</h2>
        <ul className="mt-4 grid gap-2.5 text-[15px] leading-6 text-on-ink-var">
          <li>{cost === null ? "Interviews aren’t open yet. Please check back soon." : `Uses up to ${cost} credits. You have ${formatNumber(p.credits)}.`}</li>
          {cost !== null && <li>You pay only for the rounds you answer, and for the report.</li>}
          <li>{p.resumeNumber ? `Questions can use your resume (v${p.resumeNumber}).` : "Add a resume first if you want questions about your own work."}</li>
          <li>Credits come back if we can’t write your report, or if you leave before answering.</li>
          <li>Scores are learning indicators, not hiring predictions.</li>
        </ul>
        {!p.aiConsent && <p className="mt-4 text-[15px] leading-6">AI processing is off. <Link href={candidatePath("/settings")} className="font-bold text-teal underline underline-offset-4">Turn it on in Settings</Link> to start.</p>}
        {short && <p className="mt-4 text-[15px] leading-6">You need {cost! - p.credits} more credits. <Link href={candidatePath("/billing")} className="font-bold text-teal underline underline-offset-4">Top up</Link></p>}
        <Button type="submit" size="lg" variant="paper" pending={pending} disabled={!p.aiConsent || short || cost === null} className="mt-6 w-full">{pending ? "Starting…" : "Start now"}</Button>
      </Card>
      {error && <Notice kind="error" className="lg:col-span-2">{error}</Notice>}
    </form>
  );
}
