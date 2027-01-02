"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { SectionKey } from "@/modules/resume/resume-version.model";
import { api, errorText } from "@/lib/api-client";
import { SCORE_NOTE } from "@/lib/site";
import { cn } from "@/lib/class-names";
import { answerMissingAction } from "@/modules/resume/resume.actions";
import type { ResumeView } from "@/modules/resume/resume.controller";
import { ResumePaper, SECTION_LABEL } from "./resume-paper";

export function ResumeGuide({ resume }: { resume: ResumeView }) {
  const first = resume.suggestions[0]?.section ?? resume.missing[0]?.section ?? "summary";
  const [active, setActive] = useState<SectionKey>(first);
  const [sheet, setSheet] = useState(false);
  const missing = resume.missing.find((m) => m.section === active) ?? resume.missing[0];
  const count = resume.suggestions.filter((s) => s.section === active).length;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)_320px] xl:grid-cols-[294px_minmax(0,1fr)_377px]">
      {/* Phones and small tablets: a chip row. Wider screens: the section card from the design. */}
      <div role="group" aria-label="Resume sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:hidden">
        {resume.sections.map((s) => (
          <button key={s.key} type="button" aria-pressed={active === s.key} onClick={() => setActive(s.key)} className={cn("min-h-11 shrink-0 rounded-chip px-4 text-[15px] font-semibold", active === s.key ? "bg-teal text-on-teal" : "bg-card text-text-soft shadow-card")}>
            {SECTION_LABEL[s.key]} <span className="font-bold">{s.score}</span>
          </button>
        ))}
      </div>
      <div className="hidden rounded-panel bg-card p-3 shadow-card lg:block">
        <div role="group" aria-label="Resume sections" className="grid gap-1">
          {resume.sections.map((s) => {
            const on = active === s.key;
            return (
              <button key={s.key} type="button" aria-pressed={on} onClick={() => setActive(s.key)} className={cn("w-full rounded-card px-4 pb-3.5 pt-3.5 text-left", on ? "bg-teal text-on-teal" : "text-text-soft hover:bg-surface")}>
                <span className="flex justify-between text-[16px] font-bold leading-6"><span>{SECTION_LABEL[s.key]}</span><span>{s.score}</span></span>
                <span aria-hidden="true" className={cn("mt-2 block h-1.5 overflow-hidden rounded-chip", on ? "bg-teal-soft" : "bg-muted")}>
                  <span className={cn("block h-full rounded-chip", on ? "bg-on-teal" : "bg-bar-good")} style={{ width: `${s.score}%` }} />
                </span>
                <span className={cn("mt-2.5 block text-[13px] leading-5", !on && "text-text-var")}>{s.note}</span>
              </button>
            );
          })}
        </div>
        <p className="px-2 pb-1 pt-4 text-[13px] leading-4 text-text-var">{SCORE_NOTE}</p>
      </div>

      <div>
        <ResumePaper content={resume.content} active={active} />
        <p className="mt-3 text-[13px] leading-5 text-text-var lg:hidden">{SCORE_NOTE}</p>
        <Button size="lg" className="mt-4 w-full lg:hidden" onClick={() => setSheet(true)}>
          {count ? `See ${count} suggestion${count === 1 ? "" : "s"}` : missing ? "Answer a question" : "See feedback"}
        </Button>
      </div>

      <div className="hidden gap-3 lg:grid">
        <Suggestions key={active} resume={resume} active={active} onJump={setActive} />
        {missing && <Missing key={missing.id} versionId={resume.id} item={missing} idPrefix="side" />}
      </div>
      <Sheet open={sheet} onClose={() => setSheet(false)} title={SECTION_LABEL[active]}>
        <div className="grid gap-4">
          <Suggestions resume={resume} active={active} onJump={setActive} flat />
          {missing && <Missing key={missing.id} versionId={resume.id} item={missing} idPrefix="sheet" />}
        </div>
      </Sheet>
    </div>
  );
}

function Suggestions({ resume, active, onJump, flat }: { resume: ResumeView; active: SectionKey; onJump: (k: SectionKey) => void; flat?: boolean }) {
  const router = useRouter();
  const [refreshing, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [error, setError] = useState("");
  const list = resume.suggestions.filter((s) => s.section === active);
  const item = list[0];
  const box = cn(!flat && "rounded-panel bg-card p-6 shadow-card");
  const pending = busy || refreshing;

  async function decide(body: { action: "accept" | "reject" } | { action: "edit"; text: string }) {
    if (!item) return;
    setBusy(true);
    setError("");
    try {
      await api(`/resumes/${resume.id}/suggestions/${item.id}`, { method: "POST", body });
      setEdit(null);
      start(() => router.refresh());
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!item) {
    const other = resume.suggestions[0];
    return (
      <div className={box}>
        <p className="eyebrow text-primary">{SECTION_LABEL[active]}</p>
        <p className="mt-2 text-text-soft">No open suggestions here.</p>
        {other && <Button variant="outline" className="mt-4" onClick={() => onJump(other.section)}>Go to {SECTION_LABEL[other.section]}</Button>}
      </div>
    );
  }
  return (
    <section aria-label="Suggestion" className={box}>
      <p className="eyebrow text-primary">{SECTION_LABEL[active]} · 1 of {list.length}</p>
      <p className="mt-3 text-[14px] leading-6 text-text-var"><span className="sr-only">Now: </span><del>{item.original}</del></p>
      {edit === null ? (
        <p className="mt-3 rounded-input bg-surface px-4 py-3 text-[16px] leading-6"><span className="sr-only">Suggested: </span>{item.proposed}</p>
      ) : (
        <textarea aria-label="Your version" autoFocus rows={4} maxLength={600} value={edit} onChange={(e) => setEdit(e.target.value)} className="mt-3 block w-full rounded-input border-[1.5px] border-primary bg-surface px-4 py-3 text-[16px] leading-6" />
      )}
      <p className="mt-3 text-[14px] leading-5 text-text-var">{edit === null ? item.reason : "Only add details that are true."}</p>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {edit === null ? (
          <>
            <Button pending={pending} onClick={() => decide({ action: "accept" })}>Accept</Button>
            <Button variant="outline" pending={pending} className="px-[18px]" onClick={() => setEdit(item.proposed)}>Edit</Button>
            <Button variant="ghost" pending={pending} className="font-semibold" onClick={() => decide({ action: "reject" })}>Reject</Button>
          </>
        ) : (
          <>
            <Button pending={pending} disabled={edit.trim().length < 3} onClick={() => decide({ action: "edit", text: edit })}>Use my version</Button>
            <Button variant="ghost" pending={pending} onClick={() => setEdit(null)}>Cancel</Button>
          </>
        )}
      </div>
      {error && <Notice kind="error" className="mt-3">{error}</Notice>}
    </section>
  );
}

function Missing({ versionId, item, idPrefix }: { versionId: string; item: ResumeView["missing"][number]; idPrefix: string }) {
  const [state, action, pending] = useActionState(answerMissingAction, null);
  const error = state && !state.ok ? (state.fields?.answer?.[0] ?? state.message) : undefined;
  const id = `${idPrefix}-answer`;
  return (
    <form action={action} noValidate className="rounded-panel bg-ink p-6 text-on-ink">
      <p className="eyebrow text-teal">Missing information</p>
      <h2 className="title mt-2 text-[23px] leading-[1.15]">{item.question}</h2>
      <p className="mt-3 text-[14px] leading-6 text-on-ink-var">Tell us one real feature or result. We won’t write it for you.</p>
      <input type="hidden" name="versionId" value={versionId} />
      <input type="hidden" name="missingId" value={item.id} />
      <label htmlFor={id} className="mt-3 block text-[14px] font-semibold leading-6">Your answer</label>
      <input id={id} name="answer" maxLength={400} placeholder={item.hint} defaultValue={state && !state.ok ? state.values?.answer : ""} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="mt-2.5 h-[52px] w-full rounded-input border-[1.5px] border-ink-line bg-ink-raised px-4 text-[16px] text-on-ink placeholder:text-on-ink-var" />
      {error && <p id={`${id}-error`} role="alert" className="mt-2 text-[14px] text-teal-soft">{error}</p>}
      <Button type="submit" variant="paper" pending={pending} className="mt-3">{pending ? "Adding…" : "Add to resume"}</Button>
    </form>
  );
}
