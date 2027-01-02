import type { ReactNode } from "react";
import type { SectionKey } from "@/modules/resume/resume-version.model";
import { cn } from "@/lib/class-names";
import type { ResumeView } from "@/modules/resume/resume.controller";

export const SECTION_LABEL: Record<SectionKey, string> = { summary: "Summary", experience: "Experience", projects: "Projects", skills: "Skills", education: "Education" };

function Block({ k, active, children }: { k: SectionKey; active: SectionKey; children: ReactNode }) {
  return (
    <section className={cn("-mx-2.5 rounded-xl border-2 px-2 py-1.5", active === k ? "border-primary" : "border-transparent")}>
      <h3 className="text-[12px] font-bold uppercase leading-5 tracking-[0.1em] text-text-var">{SECTION_LABEL[k]}</h3>
      <div className="mt-1 text-[15px] leading-[25px] text-text">{children}</div>
    </section>
  );
}

export function ResumePaper({ content: c, active }: { content: ResumeView["content"]; active: SectionKey }) {
  const none = <p className="text-text-var">Not on your resume yet.</p>;
  return (
    <article aria-label="Resume preview" className="rounded-panel bg-card px-6 py-6 shadow-card sm:px-12 sm:py-11">
      <h2 className="title text-[30px] leading-9">{c.name || "Your name"}</h2>
      <p className="mt-1 break-words border-b-2 border-text pb-4 text-[15px] leading-6 text-text-var">{[c.location, c.email, c.phone].filter(Boolean).join(" · ")}</p>
      <div className="mt-3 grid gap-1.5">
        <Block k="summary" active={active}>{c.summary ? <p>{c.summary}</p> : none}</Block>
        <Block k="experience" active={active}>
          {c.experience.length ? c.experience.map((e, i) => (
            <div key={i} className={cn(i > 0 && "mt-3")}>
              <p className="flex justify-between gap-4"><strong className="font-bold">{[e.title, e.org].filter(Boolean).join(" · ")}</strong><span className="shrink-0 text-text-var max-sm:max-w-[40%] max-sm:shrink">{e.dates}</span></p>
              <ul className="list-disc pl-[18px]">{e.bullets.map((b, n) => <li key={n}>{b}</li>)}</ul>
            </div>
          )) : none}
        </Block>
        <Block k="projects" active={active}>{c.projects.length ? c.projects.map((p, i) => <p key={i}>{p.name && <strong className="font-bold">{p.name}</strong>}{p.name && p.detail && " — "}{p.detail}</p>) : none}</Block>
        <Block k="skills" active={active}>{c.skills.length ? <p>{c.skills.join(" · ")}</p> : none}</Block>
        <Block k="education" active={active}>{c.education.length ? c.education.map((e, i) => <p key={i}>{e}</p>) : none}</Block>
      </div>
    </article>
  );
}
