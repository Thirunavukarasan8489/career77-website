import type { ReactNode } from "react";
import { pageTitle } from "@/components/marketing/page-text";
import { ButtonLink } from "@/components/ui/button";
import { toneClass, type Tone } from "@/components/ui/card";
import { CheckIcon, UploadIcon } from "@/components/ui/icons";
import { pageMeta } from "@/lib/page-meta";
import { cn } from "@/lib/class-names";

export const metadata = pageMeta(
  "/how-it-works",
  "How it works",
  "Upload your resume, pick a target role, take a six-round AI mock interview, then follow a roadmap of short lessons and re-tests built from your report.",
);

const numberTone: Record<Tone, string> = { card: "text-muted", panel: "text-panel-line", ink: "text-ink-line", outline: "text-muted" };
const bodyTone: Record<Tone, string> = { card: "text-text-var", panel: "text-on-panel", ink: "text-on-ink-var", outline: "text-text-var" };

function Step({ n, title, body, tone, visual, flip }: { n: string; title: string; body: string; tone: Tone; visual: ReactNode; flip?: boolean }) {
  return (
    <li className={cn("grid items-center gap-8 rounded-hero p-7 lg:p-12", toneClass[tone], flip ? "lg:grid-cols-[1.1fr_1fr]" : "lg:grid-cols-[1fr_1.1fr]")}>
      <div className={cn(flip && "lg:order-2")}>
        <p aria-hidden="true" className={cn("font-heading text-[88px] font-extrabold leading-none tracking-[-0.04em]", numberTone[tone])}>{n}</p>
        <h2 className="display text-[clamp(30px,3.1vw,44px)] leading-[1.03] tracking-[-0.03em]">{title}</h2>
        <p className={cn("mt-3.5 max-w-[500px] text-[17px] leading-[26px]", bodyTone[tone])}>{body}</p>
      </div>
      <div>{visual}</div>
    </li>
  );
}

const rounds = ["Introduction", "Resume deep-dive", "Technical", "Problem-solving", "Behavioural", "Final"];
const plan = [
  ["Component testing basics", "Done"],
  ["Mocking API calls", "Done"],
  ["Quick check: testing", "10 questions"],
  ["Re-test: technical round", "Short interview"],
] as const;

export default function HowItWorksPage() {
  return (
    <>
      <section className="wrap-site grid items-end gap-x-10 gap-y-6 pt-[88px] lg:grid-cols-[1fr_380px]">
        <h1 className={pageTitle}>From resume to <span className="highlight">ready</span>.</h1>
        <p className={"text-[17px] leading-[1.6] text-text-var lg:pb-0"}>A simple loop. Each step feeds the next, so practice time goes where it counts — not where it&apos;s comfortable.</p>
      </section>

      <ol className="wrap-site mt-14 grid gap-4">
        <Step
          n="01" tone="card" title="Upload your resume"
          body="PDF or DOCX. We split it into sections, score each one and suggest edits you approve. If a detail is missing, we ask — we never fill it in."
          visual={
            <div className="grid place-items-center rounded-panel border-2 border-dashed border-outline px-6 py-10 text-center">
              <span className="grid size-16 place-items-center rounded-[20px] bg-panel text-on-panel"><UploadIcon size={28} /></span>
              <p className="mt-3 text-[19px] font-semibold leading-7">Drop your resume here</p>
              <p className="mt-1.5 text-[14px] leading-6 text-text-var">PDF or DOCX · up to 5 MB · stored securely in India</p>
            </div>
          }
        />
        <Step
          n="02" tone="ink" flip title="Pick where you're headed"
          body="Choose a target role and see the skills it expects. Your gaps are ranked, so you know where to start."
          visual={
            <div className="rounded-panel bg-ink-raised p-6">
              <p className="text-[13px] leading-6 text-on-ink-var">Target role</p>
              <p className="title mt-1 text-[26px] leading-[1.2] tracking-[-0.01em]">Frontend Developer · Mid level</p>
              <ul className="mt-3 flex flex-wrap gap-2 text-[14px] leading-5">
                <li className="rounded-chip bg-panel-deep px-3 py-2">React · have</li>
                <li className="rounded-chip bg-panel-deep px-3 py-2">JavaScript · have</li>
                <li className="rounded-chip bg-panel px-3 py-2">APIs · growing</li>
                <li className="px-3 py-2 text-teal">Testing · gap</li>
                <li className="px-3 py-2 text-teal">Accessibility · gap</li>
              </ul>
            </div>
          }
        />
        <Step
          n="03" tone="panel" title="Take the mock interview"
          body="Six timed rounds in voice or text. Follow-ups come from what you actually said. Captions are always on."
          visual={
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {rounds.map((r, i) => (
                <li key={r} className="min-h-[84px] rounded-[20px] bg-panel-deep p-4">
                  <p className="text-[12px] font-bold leading-6 text-on-panel-var">Round {i + 1}</p>
                  <p className="title text-[19px] leading-6 tracking-[-0.01em]">{r}</p>
                </li>
              ))}
            </ol>
          }
        />
        <Step
          n="04" tone="card" flip title="Report → roadmap → re-test"
          body="Your report turns weak answers into short lessons. Re-test when you're ready and watch the score move."
          visual={
            <ul className="grid gap-2.5">
              {plan.map(([label, note], i) => (
                <li key={label} className="flex items-center gap-3.5 rounded-input bg-surface px-[18px] py-3.5">
                  <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold", i < 2 ? "bg-panel text-on-panel" : "bg-ink text-on-ink")}>
                    {i < 2 ? <CheckIcon size={15} /> : i + 1}
                  </span>
                  <span className="flex-1 text-[16px] font-semibold leading-6">{label}</span>
                  <span className="text-[13px] text-text-var">{note}</span>
                </li>
              ))}
            </ul>
          }
        />
      </ol>

      <section className="wrap-site my-24 flex flex-wrap items-center justify-between gap-6">
        <h2 className="display text-[clamp(34px,3.6vw,54px)] leading-none tracking-[-0.035em]">Step one takes two minutes.</h2>
        <ButtonLink href="/login" size="xl">Upload my resume</ButtonLink>
      </section>
    </>
  );
}
