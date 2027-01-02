"use client";

import { useState } from "react";
import { cn } from "@/lib/class-names";
import type { ReportView } from "@/modules/report/report.controller";

export function ReportAnswers({ items, voice }: { items: ReportView["items"]; voice: boolean }) {
  // Opens on the weakest answer, because that is where practice helps most.
  const [open, setOpen] = useState(() => items.reduce((low, x, i) => (x.score < (items[low]?.score ?? 11) ? i : low), 0));
  const a = items[open];
  if (!a) return null;
  return (
    <>
      <div className="h-fit rounded-hero bg-card px-3 pb-3 pt-5 shadow-card">
        <h2 className="eyebrow px-3 text-text-var">Answers</h2>
        <ol className="mt-3 grid gap-0.5">
          {items.map((x, i) => (
            <li key={x.n}>
              <button
                type="button"
                aria-pressed={i === open}
                onClick={() => {
                  setOpen(i);
                  if (window.matchMedia("(max-width: 979px)").matches) document.getElementById("answer")?.scrollIntoView({ block: "start" });
                }}
                className={cn("grid min-h-12 w-full grid-cols-[36px_1fr_auto] items-center rounded-input px-3 text-left text-[15px]", i === open ? "bg-teal text-on-teal" : "text-text-soft hover:bg-surface")}
              >
                <span className="text-[13px] font-bold">Q{x.n}</span>
                <span className="truncate pr-3">{x.title}</span>
                <span className="text-[16px] font-bold">{x.score.toFixed(1)}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <article id="answer" aria-live="polite" className="scroll-mt-4 rounded-hero bg-card px-[22px] py-8 shadow-card sm:p-9">
        <p className="eyebrow text-primary">{a.round} · Q{a.n} · {a.score.toFixed(1)}/10</p>
        <h2 className="title mt-3 text-[clamp(24px,2.5vw,35px)] leading-[1.08]">“{a.question}”</h2>
        <div className="mt-4 rounded-card bg-surface px-[18px] py-4">
          <p className="text-[13px] leading-6 text-text-var">Your answer{voice && " · from captions"}</p>
          <p className="whitespace-pre-wrap text-[16px] leading-[23px] text-text-soft">{a.answer}</p>
        </div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {([["What worked", a.worked], ["To strengthen", a.strengthen]] as const).map(([t, v]) => (
            <div key={t} className="rounded-card border-[1.5px] border-outline p-4">
              <h3 className="text-[15px] font-bold leading-6">{t}</h3>
              <p className="mt-0.5 text-[15px] leading-6 text-text-var">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-card bg-panel px-[18px] py-[18px] text-on-panel">
          <h3 className="text-[14px] font-extrabold leading-6">A stronger sample answer</h3>
          <p className="mt-1 whitespace-pre-wrap text-[16px] leading-6">{a.sample}</p>
        </div>
        {a.missing.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-text-var">Missing concepts:</span>
            {a.missing.map((m) => <span key={m} className="rounded-chip border-[1.5px] border-primary px-3 py-1.5 text-[14px] leading-5 text-primary">{m}</span>)}
          </div>
        )}
      </article>
    </>
  );
}
