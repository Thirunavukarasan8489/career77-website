import type { Metadata } from "next";
import Link from "next/link";
import { NotificationList } from "@/components/portal/notification-list";
import { ReportList } from "@/components/portal/report-list";
import { Chip } from "@/components/ui/chip";
import { ProgressBar, SkillBar } from "@/components/ui/progress-bar";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MicIcon } from "@/components/ui/icons";
import { cn } from "@/lib/class-names";
import { formatNumber, formatShortDate, getGreeting } from "@/lib/format";
import { requirePage } from "@/modules/auth/session";
import { getDashboard } from "@/modules/candidate/candidate-dashboard";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Home" };

export default async function DashboardPage() {
  const { candidate } = await requirePage();
  const d = await getDashboard(candidate);
  const first = candidate.name.split(/\s+/)[0];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Card tone="panel" as="section" className="flex flex-col justify-center rounded-hero p-6 sm:p-10 lg:col-span-8 lg:min-h-[380px]">
        <p className="text-[15px] font-semibold leading-6">{getGreeting()}, {first}</p>
        <h1 className="display mt-4 max-w-[18ch] text-[clamp(38px,4.6vw,66px)] leading-[0.93]">{d.headline}</h1>
        <ul className="mt-6 flex flex-wrap gap-2">
          {d.facts.map((f) => <li key={f}><Chip className="bg-panel-deep">{f}</Chip></li>)}
        </ul>
        <div className="mt-[22px] flex flex-wrap gap-2.5">
          {d.voiceOpen ? (
            <>
              <ButtonLink href={candidatePath("/interviews/new?mode=voice")} size="lg" variant="on-panel"><MicIcon size={20} />Start voice interview</ButtonLink>
              <ButtonLink href={candidatePath("/interviews/new?mode=text")} size="lg" variant="outline-light" className="px-6">Start in text</ButtonLink>
            </>
          ) : (
            <ButtonLink href={candidatePath("/interviews/new?mode=text")} size="lg" variant="on-panel">Start in text</ButtonLink>
          )}
          {!d.resume && <ButtonLink href={candidatePath("/resume")} size="lg" variant="outline-light" className="px-6">Add your resume</ButtonLink>}
        </div>
      </Card>

      <Card as="section" aria-labelledby="credits" className="flex flex-col rounded-hero p-7 lg:col-span-4">
        <h2 id="credits" className="text-[14px] leading-6 text-text-var">AI credits</h2>
        <p className="display mt-1 text-[clamp(56px,6vw,86px)] leading-none">{formatNumber(d.credits)}</p>
        <p className="mt-3 text-[14px] leading-6 text-text-var">{d.plan.name} plan{d.plan.endsAt && ` · until ${formatShortDate(d.plan.endsAt)}`}</p>
        <ProgressBar value={d.plan.includedCredits ? (d.credits / Math.max(d.credits, d.plan.includedCredits)) * 100 : 0} label="Credits left" className="mt-[18px]" />
        <div className="mt-3 lg:mt-auto lg:pt-6"><ButtonLink href={candidatePath("/billing")} variant="accent">Top up</ButtonLink></div>
      </Card>

      <Card tone="ink" as="section" aria-labelledby="score" className="flex flex-col rounded-hero p-7 lg:col-span-3 lg:min-h-[270px]">
        <h2 id="score" className="text-[14px] font-semibold leading-6 text-on-ink-var">Resume score</h2>
        {d.resume ? (
          <>
            <p className="display mt-1 text-[clamp(72px,6.8vw,98px)] leading-[0.95]"><Link href={candidatePath("/resume")} className="hover:text-teal">{d.resume.score}</Link></p>
            <p className="mt-3 text-[14px] font-bold leading-6 text-teal">
              {d.resume.change === null ? `Version ${d.resume.number}` : d.resume.change === 0 ? "Same as version 1" : `${d.resume.change > 0 ? "↑" : "↓"} ${Math.abs(d.resume.change)} since version 1`}
            </p>
          </>
        ) : (
          <p className="mt-3 text-[16px] leading-6">Upload your resume to see how each section reads. <Link href={candidatePath("/resume")} className="font-bold text-teal underline underline-offset-4">Add resume</Link></p>
        )}
        <p className="mt-2 text-[13px] leading-5 text-on-ink-var lg:mt-auto lg:pt-4">Learning indicator — not a hiring prediction.</p>
      </Card>

      <Card as="section" aria-labelledby="skills" className="rounded-hero p-7 lg:col-span-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="skills" className="title text-[23px]">Skill progress</h2>
          <span className="text-right text-[14px] text-text-var">{candidate.targetRoleName}</span>
        </div>
        {d.skills.length ? (
          <div className="mt-2.5 grid gap-[14px]">{d.skills.map((s) => <SkillBar key={s.name} name={s.name} value={s.value} />)}</div>
        ) : (
          <p className="mt-4 text-text-var">Finish an interview and your skill levels appear here.</p>
        )}
      </Card>

      <Card tone="panel" as="section" aria-labelledby="next" className="flex flex-col rounded-hero p-7 lg:col-span-4">
        <h2 id="next" className="text-[14px] font-semibold leading-6">Next roadmap module</h2>
        {d.next ? (
          <>
            <p className="display mt-1 text-[36px] leading-[1.02] tracking-[-0.035em]">{d.next.title}</p>
            <p className="mt-2.5 text-[14px] leading-6">{d.next.reason} · lesson {Math.min(d.next.done + 1, d.next.lessons)} of {d.next.lessons}</p>
            <div aria-hidden="true" className="mt-2 flex gap-1">
              {Array.from({ length: d.next.lessons }, (_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-chip", i < d.next!.done ? "bg-black" : "bg-teal-soft")} />)}
            </div>
            <div className="mt-3 lg:mt-auto lg:pt-6"><ButtonLink href={candidatePath(`/training/${d.next.slug}`)} variant="on-ink">Continue</ButtonLink></div>
          </>
        ) : (
          <>
            <p className="display mt-1 text-[36px] leading-[1.02] tracking-[-0.035em]">Pick a first lesson</p>
            <p className="mt-2.5 text-[14px] leading-6">Reports add lessons for your weaker skills. You can also start with any lesson now.</p>
            <div className="mt-3 lg:mt-auto lg:pt-6"><ButtonLink href={candidatePath("/training")} variant="on-ink">See lessons</ButtonLink></div>
          </>
        )}
      </Card>

      <Card as="section" aria-labelledby="reports" className="rounded-hero p-7 sm:px-8 lg:col-span-7">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reports" className="title text-[23px]">Recent reports</h2>
          <Link href={candidatePath("/reports")} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-primary hover:underline">View all</Link>
        </div>
        {d.reports.length ? <ReportList rows={d.reports} /> : <p className="mt-2 text-text-var">No reports yet. Your first one is ready soon after your first interview.</p>}
      </Card>

      <Card as="section" aria-labelledby="notes" className="rounded-hero p-7 lg:col-span-5">
        <h2 id="notes" className="title mb-2.5 text-[23px]">Notifications</h2>
        {d.notifications.length ? <NotificationList items={d.notifications} /> : <p className="border-t border-outline pt-4 text-text-var">Nothing new. We’ll tell you when a report or resume is ready.</p>}
      </Card>
    </div>
  );
}
