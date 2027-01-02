import type { ReactNode } from "react";
import { Eyebrow, lead, pageTitle } from "@/components/marketing/page-text";
import { SkillBar } from "@/components/ui/progress-bar";
import { ButtonLink } from "@/components/ui/button";
import { toneClass, type Tone } from "@/components/ui/card";
import { pageMeta } from "@/lib/page-meta";
import { cn } from "@/lib/class-names";

export const metadata = pageMeta(
  "/features",
  "Features",
  "Seven tools that work together: AI mock interviews, voice practice, a resume guide, skill gap analysis, a learning roadmap, short lessons and progress tracking.",
);

const eyebrowTone: Record<Tone, string> = { card: "text-primary", panel: "text-on-panel", ink: "text-teal", outline: "text-primary" };

function Tile({ tone, eyebrow, title, className, children }: { tone: Tone; eyebrow: string; title: string; className?: string; children?: ReactNode }) {
  return (
    <article className={cn("rounded-hero px-8 py-[34px]", toneClass[tone], className)}>
      <Eyebrow className={eyebrowTone[tone]}>{eyebrow}</Eyebrow>
      <h2 className="display mt-3 text-[clamp(28px,2.5vw,36px)] leading-none tracking-[-0.035em]">{title}</h2>
      {children}
    </article>
  );
}

const wave = [16, 28, 44, 34, 58, 48, 22, 38, 64, 52, 26, 18, 40, 60, 46, 30, 20, 44, 34, 18];

export default function FeaturesPage() {
  return (
    <>
      <section className="wrap-site pt-[88px]">
        <h1 className={cn(pageTitle, "max-w-[900px] [text-wrap:wrap]")}>Everything a coach does. <span className="highlight">On your schedule.</span></h1>
        <p className={cn(lead, "mt-5 max-w-[620px]")}>Seven tools that work alone and get smarter together — your resume shapes your interview, your interview shapes your roadmap.</p>
      </section>

      <div className="wrap-site mt-14 grid gap-4 lg:grid-cols-6 lg:px-12">
        <article className={cn("grid items-center gap-7 rounded-hero px-8 py-[34px] lg:col-span-4 lg:grid-cols-2", toneClass.card)}>
          <div>
            <Eyebrow className="text-primary">AI mock interview</Eyebrow>
            <h2 className="display mt-3 text-[clamp(28px,2.5vw,36px)] leading-none tracking-[-0.035em]">It listens. Then it digs deeper.</h2>
            <p className="mt-3.5 text-[16px] leading-6 text-text-var">Role-based questions from your resume. Vague answer? Expect a follow-up. Nailed it? Difficulty goes up.</p>
          </div>
          <div className="grid gap-2.5 text-[15px] leading-6">
            <p className="rounded-[20px] rounded-bl-[4px] bg-surface px-4 py-3 text-text-soft"><span className="sr-only">Interviewer: </span>You mentioned caching. What breaks when the cache is stale?</p>
            <p className="ml-auto w-[95%] rounded-[20px] rounded-br-[4px] bg-panel px-4 py-3 text-on-panel"><span className="sr-only">You: </span>Users see old prices until it refreshes, so I&apos;d…</p>
            <p className="rounded-[20px] rounded-bl-[4px] bg-surface px-4 py-3 text-text-soft"><span className="sr-only">Interviewer: </span>How would you invalidate it safely?</p>
          </div>
        </article>

        <Tile tone="panel" eyebrow="Voice interview" title="Say it out loud." className="lg:col-span-2">
          <div aria-hidden="true" className="mt-3 flex h-16 items-end gap-1">
            {wave.map((h, i) => <span key={i} className="flex-1 rounded-[4px] bg-on-panel" style={{ height: h }} />)}
          </div>
          <p className="mt-3 text-[15px] leading-6">Live captions, interruptions, reconnects and a text fallback. Recording is off unless you turn it on.</p>
        </Tile>

        <Tile tone="ink" eyebrow="AI resume guide" title="Edits you approve. Facts you own." className="lg:col-span-3">
          <div className="mt-4 grid gap-3.5 text-[15px] leading-6">
            <p className="rounded-input bg-ink-raised px-3.5 py-3.5 text-on-ink-var line-through"><span className="sr-only">Before: </span>Worked on the dashboard and made it faster.</p>
            <p className="rounded-input border-2 border-panel bg-ink-raised px-3 py-3"><span className="sr-only">Suggested: </span>Rebuilt the dashboard&apos;s data layer, removing duplicate API calls.</p>
          </div>
          <div aria-hidden="true" className="mt-3.5 flex items-center gap-2 text-[15px] font-bold">
            <span className="rounded-chip bg-paper px-4 py-2 text-on-paper">Accept</span>
            <span className="rounded-chip border-[1.5px] border-on-ink px-3.5 py-2">Edit</span>
            <span className="px-3 py-2 text-on-ink-var">Reject</span>
          </div>
        </Tile>

        <Tile tone="card" eyebrow="Skill gap analysis" title="Know exactly what's missing." className="lg:col-span-3">
          <div className="mt-4 grid gap-3.5">
            <SkillBar name="React" value={88} showLevel={false} />
            <SkillBar name="Performance" value={58} showLevel={false} />
            <SkillBar name="Testing" value={30} showLevel={false} />
            <SkillBar name="Accessibility" value={24} showLevel={false} />
          </div>
        </Tile>

        <Tile tone="card" eyebrow="Learning roadmap" title="A plan that updates itself." className="lg:col-span-2">
          <p className="mt-3.5 text-[15px] leading-6 text-text-var">Every report adds lessons for your weakest skills, then a re-test.</p>
        </Tile>
        <Tile tone="panel" eyebrow="Training library" title="Ten-minute lessons." className="lg:col-span-2">
          <p className="mt-3.5 text-[15px] leading-6">STAR answers, explaining projects, system basics and more — with quick knowledge checks.</p>
        </Tile>
        <Tile tone="card" eyebrow="Progress tracking" title="Watch yourself improve." className="lg:col-span-2">
          <svg viewBox="0 0 260 64" className="mx-auto mt-5 h-16 w-full max-w-[260px]" role="img" aria-label="Example chart: scores rising over five sessions">
            <polyline points="8,56 68,46 128,40 188,24 248,10" fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="248" cy="10" r="5" fill="var(--primary)" />
          </svg>
        </Tile>
      </div>

      <section className="wrap-site my-24">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-hero border border-outline p-7 lg:p-12">
          <div className="max-w-[640px]">
            <h2 className="display text-[clamp(28px,2.4vw,34px)] leading-[1.05] tracking-[-0.03em]">Honest by design.</h2>
            <p className="mt-1.5 text-[16px] leading-6 text-text-var">The AI never invents experience. Scores guide practice and never predict hiring. Your reports stay private.</p>
          </div>
          <ButtonLink href="/login" size="xl" className="px-[30px]">Try every tool free</ButtonLink>
        </div>
      </section>
    </>
  );
}
