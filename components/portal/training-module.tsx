"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckIcon } from "@/components/ui/icons";
import { cn } from "@/lib/class-names";
import { completeLessonAction, submitQuizAction, type QuizState } from "@/modules/roadmap/roadmap.actions";
import { candidatePath } from "@/lib/site";

type Props = { slug: string; title: string; summary: string; lessons: { title: string; body: string }[]; quiz: { q: string; options: string[] }[]; done: number[]; complete: boolean };

export function TrainingModule({ slug, title, summary, lessons, quiz, done: initial, complete }: Props) {
  const [done, setDone] = useState(initial);
  const next = lessons.findIndex((_, i) => !initial.includes(i));
  const [step, setStep] = useState(next === -1 ? lessons.length : next); // the step after the last lesson is the quiz
  const [answers, setAnswers] = useState<(number | null)[]>(() => quiz.map(() => null));
  const [result, setResult] = useState<QuizState>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const lesson = lessons[step];
  const scored = result && !result.error ? result : null;
  const finished = complete || (scored !== null && scored.correct === scored.total && done.length === lessons.length);

  const go = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0 });
  };
  const finishLesson = () =>
    start(async () => {
      setError("");
      const res = await completeLessonAction(slug, step);
      if (!res?.ok) return setError(res?.message ?? "Please try again.");
      setDone((d) => [...new Set([...d, step])]);
      go(step + 1);
    });
  const check = () =>
    start(async () => {
      if (answers.includes(null)) return setError("Answer every question first.");
      setError("");
      const res = await submitQuizAction(slug, answers as number[]);
      if (res?.error) return setError(res.error);
      setResult(res);
    });

  return (
    <>
      <Link href={candidatePath("/roadmap")} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"><span aria-hidden="true" className="mr-1.5">←</span>Roadmap</Link>
      <h1 className="display mt-1 text-[clamp(36px,4.2vw,60px)] leading-none">{title}</h1>
      <p className="mt-3 max-w-[62ch] text-text-var">{summary}</p>
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[294px_1fr]">
        <nav aria-label="Lessons" className="rounded-panel bg-card p-3 shadow-card">
          <ol className="grid gap-1">
            {[...lessons.map((l) => l.title), "Quick check"].map((t, i) => {
              const ok = i < lessons.length ? done.includes(i) : finished;
              return (
                <li key={t}>
                  <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => go(i)} className={cn("flex min-h-12 w-full items-center gap-3 rounded-input px-3 text-left text-[15px] font-medium", i === step ? "bg-teal font-bold text-on-teal" : "text-text-soft hover:bg-surface")}>
                    <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold", ok ? "bg-panel text-on-panel" : "bg-muted text-text")}>{ok ? <CheckIcon size={14} /> : i + 1}</span>
                    {t}{ok && <span className="sr-only">, done</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <Card as="section" className="rounded-hero p-6 sm:p-9">
          {lesson ? (
            <>
              <h2 className="title text-[28px] leading-tight">{lesson.title}</h2>
              <div className="mt-4 grid max-w-[68ch] gap-4 text-[17px] leading-7 text-text-soft">{lesson.body.split(/\n\n+/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
              <Button size="lg" pending={pending} className="mt-8" onClick={finishLesson}>{pending ? "Saving…" : step === lessons.length - 1 ? "Go to the quick check" : "Next lesson"}</Button>
            </>
          ) : (
            <>
              <h2 className="title text-[28px] leading-tight">Quick check</h2>
              <div className="mt-5 grid gap-7">
                {quiz.map((q, i) => (
                  <fieldset key={i} disabled={pending || !!scored}>
                    <legend className="mb-2 text-[17px] font-semibold">{q.q}</legend>
                    <div className="grid gap-2">
                      {q.options.map((o, n) => (
                        <label key={n} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-input border-[1.5px] px-4 py-2.5", answers[i] === n ? "border-primary bg-surface" : "border-outline")}>
                          <input type="radio" name={`q${i}`} checked={answers[i] === n} onChange={() => setAnswers((a) => a.map((v, k) => (k === i ? n : v)))} className="size-5 shrink-0 accent-[var(--primary)]" />
                          {o}
                        </label>
                      ))}
                    </div>
                    {scored?.results[i] && <Notice kind={scored.results[i].right ? "success" : "error"} className="mt-2">{scored.results[i].right ? "Right. " : "Not quite. "}{scored.results[i].why}</Notice>}
                  </fieldset>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {!scored && <Button size="lg" pending={pending} onClick={check}>{pending ? "Checking…" : "Check my answers"}</Button>}
                {scored && !finished && scored.correct < scored.total && <Button size="lg" onClick={() => { setResult(null); setAnswers(quiz.map(() => null)); }}>Try again</Button>}
                {scored && !finished && scored.correct === scored.total && <Notice kind="info">All right. Finish the other lessons to complete this module.</Notice>}
                {scored && finished && <><Notice kind="success">Module complete.</Notice><ButtonLink href={candidatePath("/interviews/new")} size="lg">Practise it in an interview</ButtonLink></>}
              </div>
            </>
          )}
          <div aria-live="polite">{error && <Notice kind="error" className="mt-3">{error}</Notice>}</div>
        </Card>
      </div>
    </>
  );
}
