import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/marketing/page-text";
import { CaptionBadge, MicrophonePicture } from "@/components/marketing/voice-pictures";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { toneClass, type Tone } from "@/components/ui/card";
import roles from "@/content/roles.json";
import { listPublicPlans } from "@/modules/subscription/subscription-plan.controller";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { cn } from "@/lib/class-names";
import { formatRupees } from "@/lib/format";

const description =
  "Practise real interviews with an AI coach in voice or text, improve your resume without invented facts, and close skill gaps with a personal roadmap.";

export const metadata: Metadata = {
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", url: "/", title: "Career77 — AI interview coach and resume guide", description },
};

const steps = [
  ["Upload your resume", "Section scores and edits you approve. Nothing invented."],
  ["Take a mock interview", "Six rounds, voice or text, with real follow-up questions."],
  ["Read the report", "Feedback on every answer plus a stronger sample to learn from."],
  ["Follow your roadmap", "Short lessons and re-tests that close the gaps it found."],
] as const;

const tiles: { tone: Tone; eyebrow: string; title: string; body: string }[] = [
  { tone: "card", eyebrow: "AI mock interview", title: "It listens. Then it digs deeper.", body: "Questions from your resume, follow-ups from your answers." },
  { tone: "panel", eyebrow: "AI resume guide", title: "Edits you approve. Facts you own.", body: "Accept, edit or reject every suggestion." },
  { tone: "ink", eyebrow: "Skill gap analysis", title: "Know exactly what’s missing.", body: "Compare your skills with what your target role expects." },
  { tone: "card", eyebrow: "Learning roadmap", title: "A plan that updates itself.", body: "Every report feeds new lessons and re-tests." },
];

export default async function HomePage() {
  const { plans } = await listPublicPlans();
  const prices = plans.flatMap((p) => p.monthlyPriceInPaise || []);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg` },
            { "@type": "WebSite", "@id": `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, inLanguage: "en-IN", publisher: { "@id": `${SITE_URL}/#org` } },
          ],
        }}
      />

      <section className="wrap-site pt-[88px] text-center">
        <p className="inline-flex items-center gap-2 rounded-chip border-[1.5px] border-outline px-4 py-2 text-[14px] font-semibold leading-5 text-text-soft">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
          AI mock interviews in voice or text
        </p>
        <h1 className="display mt-6 text-[clamp(48px,8vw,128px)] leading-[0.92]">
          Practise the interview. <br className="hidden sm:block" />
          <span className="highlight">Own the room.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[640px] text-[clamp(17px,1.5vw,21px)] leading-[1.5] text-text-var">
          Career77 reads your resume, interviews you like the real thing, and turns every weak answer into your next lesson.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/login" size="xl">Start a free mock interview</ButtonLink>
          <ButtonLink href="/how-it-works" variant="outline" size="xl">How it works</ButtonLink>
        </div>
      </section>

      <section aria-label="A look inside Career77" className="wrap-site mt-16">
        <div className="grid gap-4 lg:grid-cols-[1.9fr_1fr]">
          <div className="flex min-h-[420px] flex-col rounded-hero bg-card p-8 shadow-card">
            <div className="flex justify-between gap-2 text-[14px] leading-5 text-text-soft">
              <span className="rounded-chip bg-surface px-3 py-2">Technical · Q 4 of 6</span>
              <span className="rounded-chip bg-surface px-3 py-2">Recording off</span>
            </div>
            <div className="grid flex-1 place-items-center py-10 sm:py-14">
              <MicrophonePicture />
            </div>
            <p className="title text-[clamp(22px,2.1vw,30px)] leading-[1.2] tracking-[-0.01em]">“Walk me through a bug you were proud to fix.”</p>
            <p className="mt-2.5 text-[16px] leading-[26px] text-text-var">
              <CaptionBadge className="mr-2.5 align-[2px]" />
              You: The checkout total was off by a rupee on some orders, so I…
            </p>
          </div>
          <div className="grid gap-4">
            <div className={cn("rounded-hero p-7", toneClass.panel)}>
              <p className="text-[14px] font-semibold leading-6">Resume score</p>
              <p className="mt-2 font-heading text-[88px] font-extrabold leading-[0.92] tracking-[-0.03em]">
                78<span className="text-[28px] tracking-normal">/100</span>
              </p>
              <p className="mt-6 text-[13.5px] leading-5">A learning indicator — not a hiring prediction.</p>
            </div>
            <div className={cn("rounded-hero p-7", toneClass.ink)}>
              <p className="text-[14px] font-semibold leading-6 text-on-ink-var">Next on your roadmap</p>
              <p className="title mt-3 text-[28px] leading-[1.08]">Explaining trade-offs out loud</p>
              <p className="mt-4 text-[14px] leading-6 text-on-ink-var">3 lessons · 1 re-test</p>
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <h2 className="mr-1.5 text-[14px] leading-10 text-text-var">Practise for</h2>
          <ul className="contents">
            {roles.map((r) => (
              <li key={r.slug} className="rounded-chip bg-card px-4 py-2.5 text-[14px] leading-5 text-text-soft shadow-card">{r.chip}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mt-24 border-t border-outline" />

      <section className="wrap-site grid gap-x-20 gap-y-12 pt-24 lg:grid-cols-[379px_1fr]">
        <div>
          <Eyebrow className="text-[14px] leading-6 text-primary">The loop</Eyebrow>
          <h2 className="display mt-3 text-[clamp(40px,4.4vw,63px)] leading-[0.96] tracking-[-0.04em]">Four steps. On repeat until you&apos;re ready.</h2>
          <Link href="/how-it-works" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
            See the full flow <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </div>
        <ol>
          {steps.map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[60px_1fr] items-baseline gap-x-4 gap-y-1 border-t border-outline py-6 lg:grid-cols-[60px_1fr_1fr]">
              <span aria-hidden="true" className="font-heading text-[22px] font-bold text-primary">0{i + 1}</span>
              <h3 className="title text-[clamp(26px,2.5vw,36px)] leading-[1.1] tracking-[-0.01em]">{title}</h3>
              <p className="text-[16px] leading-6 text-text-var max-lg:col-span-2">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="What you get" className="wrap-site mt-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <article key={t.eyebrow} className={cn("flex min-h-[260px] flex-col rounded-hero p-8", toneClass[t.tone])}>
            <Eyebrow className={t.tone === "card" ? "text-primary" : t.tone === "ink" ? "text-teal" : "text-on-panel"}>{t.eyebrow}</Eyebrow>
            <h3 className="display mt-3.5 text-[clamp(28px,2.7vw,40px)] leading-none tracking-[-0.035em]">{t.title}</h3>
            <p className={cn("mt-auto pt-6 text-[16px] leading-6", t.tone === "card" && "text-text-var", t.tone === "ink" && "text-on-ink-var")}>{t.body}</p>
          </article>
        ))}
      </section>

      <section className="wrap-site my-24">
        <div className="grid items-end gap-x-10 gap-y-8 rounded-[40px] bg-panel px-9 py-9 text-on-panel lg:grid-cols-[1fr_300px] lg:p-20">
          <h2 className="display text-[clamp(42px,6.2vw,92px)] leading-[0.95]">Nervous is normal. Unprepared is optional.</h2>
          <div className="grid gap-2 lg:pb-0">
            <p className="text-[17px] leading-[26px]">Start on the free plan. {prices.length > 0 ? `Paid plans from ${formatRupees(Math.min(...prices))} a month.` : "You don’t need a card."}</p>
            <ButtonLink href="/login" size="xl" variant="on-panel" className="mt-1">Create free account</ButtonLink>
            <Link href="/pricing" className="inline-flex min-h-11 items-center justify-center font-semibold hover:underline">
              Compare plans <span aria-hidden="true" className="ml-1">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
