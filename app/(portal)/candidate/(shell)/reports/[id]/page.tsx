import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddWeakSkills } from "@/components/portal/add-weak-skills";
import { SampleNote } from "@/components/portal/page-head";
import { ReportAnswers } from "@/components/portal/report-answers";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/class-names";
import { formatShortDate } from "@/lib/format";
import { requirePage } from "@/modules/auth/session";
import { getReport } from "@/modules/report/report.controller";
import { AppError } from "@/utils/errors";

export const metadata: Metadata = { title: "Interview report" };

const pace = (wpm: number) => (wpm < 110 ? "slow" : wpm <= 160 ? "comfortable" : "fast");

export default async function ReportPage({ params }: PageProps<"/candidate/reports/[id]">) {
  const { candidateId } = await requirePage();
  const r = await getReport(candidateId, (await params).id).catch((err) => {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  });
  const m = r.metrics;
  return (
    <>
      <SampleNote source={r.source} />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card as="section" className="flex flex-col justify-center gap-x-7 gap-y-6 rounded-hero p-6 sm:flex-row sm:items-center sm:justify-start sm:p-10">
          <div>
            <p className="text-[14px] leading-6 text-text-var">Overall</p>
            <p className="display text-[clamp(96px,11vw,158px)] leading-[0.92] text-primary">{r.overall.toFixed(1)}</p>
            <p className="mt-3 whitespace-nowrap text-[14px] leading-5 text-text-var">out of 10 · learning indicator</p>
          </div>
          <div>
            <p className="text-[15px] leading-6 text-text-var">{r.role} · {r.mode === "voice" ? "Voice" : "Text"} · {formatShortDate(r.at)} · {r.minutes} min</p>
            <h1 className="display mt-2.5 text-[clamp(31px,3.1vw,45px)] leading-[0.97]">{r.headline}</h1>
            <p className="mt-3 text-[14px] leading-5 text-text-var">Scores show where to practise. They don’t predict hiring outcomes.</p>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          <Card tone="ink" as="section" className="p-[22px]">
            <h2 className="text-[14px] leading-6 text-on-ink-var">{m.wpm ? "Speaking pace" : "Words written"}</h2>
            <p className="display text-[46px] leading-[1.02]">{m.wpm ?? m.words}</p>
            <p className="mt-1.5 text-[14px] font-semibold leading-5">{m.wpm ? `wpm · ${pace(m.wpm)}` : `across ${r.items.length} answer${r.items.length === 1 ? "" : "s"}`}</p>
          </Card>
          <Card as="section" className="p-[22px]">
            <h2 className="text-[14px] leading-6 text-text-var">Filler words</h2>
            <p className="display text-[46px] leading-[1.02]">{m.fillers}</p>
            <p className="mt-1.5 text-[14px] leading-5 text-text-var">{m.topFiller ? `“${m.topFiller}” ×${m.topFillerCount}` : "None found"}</p>
          </Card>
          <Card tone="panel" as="section" className="col-span-2 p-[22px]">
            <h2 className="text-[14px] leading-6">Round by round</h2>
            <ul className="mt-1 flex items-end gap-1.5">
              {r.rounds.map((x) => (
                <li key={x.key} className="flex flex-1 flex-col items-center text-center">
                  <span className="text-[12px] font-bold leading-5">{x.score.toFixed(1)}</span>
                  <span aria-hidden="true" className={cn("mt-1 w-full max-w-[90px] rounded-lg", x.score >= 8 ? "bg-white" : x.score >= 7 ? "bg-teal-soft" : "bg-teal")} style={{ height: `${Math.max(6, x.score * 6)}px` }} />
                  <span className="mt-3 text-[11px] leading-5">{x.label}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[31%_1fr]"><ReportAnswers items={r.items} voice={r.mode === "voice"} /></div>
      {r.skills.length > 0 && (
        <Card tone="ink" as="section" className="mt-4 flex flex-col justify-between gap-6 rounded-hero px-[22px] py-6 sm:p-9 lg:flex-row lg:items-center">
          <div>
            <h2 className="display text-[clamp(27px,2.7vw,39px)] leading-none tracking-[-0.03em]">Skills to work on next</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {r.skills.map((s) => <li key={s.name} className={cn("rounded-chip px-3.5 py-[7px] text-[15px] leading-6", s.score < 6 ? "bg-ink-raised text-teal" : "bg-panel text-on-panel")}><strong>{s.score.toFixed(1)}</strong> {s.name}</li>)}
            </ul>
          </div>
          <AddWeakSkills reportId={r.id} added={r.addedToRoadmap} />
        </Card>
      )}
    </>
  );
}
