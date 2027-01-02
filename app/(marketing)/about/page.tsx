import { Eyebrow } from "@/components/marketing/page-text";
import { ButtonLink } from "@/components/ui/button";
import { toneClass } from "@/components/ui/card";
import { pageMeta } from "@/lib/page-meta";
import { cn } from "@/lib/class-names";

export const metadata = pageMeta(
  "/about",
  "About",
  "Career77 is a private place to practise interviews and improve your resume. It is honest by design, privacy first and built for job seekers in India.",
);

const principles = [
  ["Honest by design", "Our AI never invents experience, skills or results. It works with what is real and asks when something is missing."],
  ["Guidance, not labels", "Scores show where to practise next. They never predict who gets hired."],
  ["Privacy first", "Separate consent for AI processing and for recording. Recording is off by default. Delete anytime."],
  ["Built for India", "Indian English accents, rupee pricing, UPI payments and data stored in India."],
] as const;

export default function AboutPage() {
  return (
    <>
      <section className="wrap-site pt-24">
        <Eyebrow className="text-[14px] leading-6 text-primary">Why we exist</Eyebrow>
        <h1 className="display mt-6 max-w-[1040px] text-[clamp(44px,6.4vw,100px)] leading-[0.955] [text-wrap:wrap]">
          Talent is everywhere. <br className="hidden lg:block" />
          <span className="text-text-var">Practice isn&apos;t.</span> <span className="highlight">We&apos;re fixing that.</span>
        </h1>
        <div className="mt-[72px] grid gap-4 lg:grid-cols-2">
          <div className={cn("rounded-hero p-9", toneClass.card)}>
            <Eyebrow className="mt-0.5 text-primary">Our story</Eyebrow>
            <p className="mt-4 text-[18px] leading-[29px] text-text-soft">[Founder story — two or three short paragraphs on why Career77 started and who it&apos;s for.]</p>
          </div>
          <div className={cn("rounded-hero p-9", toneClass.panel)}>
            <Eyebrow className="mt-0.5">What we believe</Eyebrow>
            <p className="title mt-4 text-[clamp(26px,2.5vw,36px)] leading-[1.1] tracking-[-0.01em]">
              Confidence is built in reps, not read in articles. The more real your practice, the calmer your interview.
            </p>
          </div>
        </div>
      </section>

      <div className="mt-24 border-t border-outline" />

      <section className="wrap-site pt-24">
        <h2 className="display text-[clamp(36px,4.2vw,60px)] leading-none tracking-[-0.035em]">How we build</h2>
        <ol className="mt-8">
          {principles.map(([title, body], i) => (
            <li key={title} className="grid gap-x-10 gap-y-2 border-t border-outline py-7 lg:grid-cols-[33px_1fr_568px] lg:items-baseline">
              <span aria-hidden="true" className="font-heading text-[20px] font-bold leading-6 text-primary">0{i + 1}</span>
              <h3 className="title text-[clamp(26px,2.8vw,40px)] leading-[1.1]">{title}</h3>
              <p className="text-[17px] leading-[26px] text-text-var">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="What Career77 is and is not" className="wrap-site mt-16 grid gap-4 lg:grid-cols-2">
        <div className={cn("rounded-hero px-9 py-8", toneClass.ink)}>
          <h2 className="title text-[30px] leading-[1] tracking-[-0.01em]">Career77 is</h2>
          <ul className="mt-4 grid gap-2.5 text-[18px] leading-6">
            {["A personal interview coach", "A resume and skills improver", "A private place to practise"].map((t) => <li key={t}><span aria-hidden="true">→ </span>{t}</li>)}
          </ul>
        </div>
        <div className={cn("rounded-hero px-9 py-8", toneClass.outline)}>
          <h2 className="title text-[30px] leading-[1] tracking-[-0.01em]">Career77 isn&apos;t</h2>
          <ul className="mt-4 grid gap-2.5 text-[18px] leading-6 text-text-var">
            {["A job board or application tracker", "A recruiter or employer platform", "A place that shares your results"].map((t) => <li key={t}><span aria-hidden="true">✕ </span>{t}</li>)}
          </ul>
        </div>
      </section>

      <section className="wrap-site my-24 flex flex-wrap items-center justify-between gap-6">
        <h2 className="display text-[clamp(32px,3.4vw,50px)] leading-none tracking-[-0.035em]">Questions or college partnerships?</h2>
        <ButtonLink href="/contact" size="xl" className="px-[30px]">Talk to us</ButtonLink>
      </section>
    </>
  );
}
