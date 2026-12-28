import "server-only";
import { z } from "zod";
import { SECTION_KEYS, type MissingInfo, type ResumeContent, type Suggestion } from "@/db/models/resumeVersion";
import { runJson } from "@/server/ai-gateway/client";
import { findInventedFacts } from "@/server/ai-gateway/guard";
import { RESUME_REVIEW } from "@/server/ai-gateway/prompts";
import { newId } from "@/server/shared/ids";
import { logger } from "@/server/shared/logger";
import { WEAK_START } from "./scoring";

const reviewSchema = z.object({
  suggestions: z.array(z.object({ section: z.enum(SECTION_KEYS), original: z.string(), proposed: z.string(), reason: z.string() })),
  missing: z.array(z.object({ section: z.enum(SECTION_KEYS), question: z.string(), hint: z.string() })),
});
type Review = z.infer<typeof reviewSchema>;

/** Every fact the AI is allowed to use. */
export function knownFacts(c: ResumeContent, facts: string[]): string[] {
  return [
    c.summary, ...c.skills, ...c.education, ...facts,
    ...c.experience.flatMap((e) => [e.title, e.org, e.dates, ...e.bullets]),
    ...c.projects.flatMap((p) => [p.name, p.detail]),
  ].filter(Boolean);
}

export function findLine(c: ResumeContent, section: string, line: string): boolean {
  if (section === "summary") return c.summary === line;
  if (section === "experience") return c.experience.some((e) => e.bullets.includes(line));
  if (section === "projects") return c.projects.some((p) => p.detail === line);
  return false;
}

export function replaceLine(c: ResumeContent, section: string, from: string, to: string): boolean {
  if (section === "summary" && c.summary === from) {
    c.summary = to;
    return true;
  }
  if (section === "experience") {
    for (const e of c.experience) {
      const i = e.bullets.indexOf(from);
      if (i >= 0) {
        e.bullets[i] = to;
        return true;
      }
    }
  }
  if (section === "projects") {
    const p = c.projects.find((x) => x.detail === from);
    if (p) {
      p.detail = to;
      return true;
    }
  }
  return false;
}

/** Rule-based review for development without an AI key. It only rewords or asks; it adds no facts. */
function sampleReview(c: ResumeContent): Review {
  const suggestions: Review["suggestions"] = [];
  const missing: Review["missing"] = [];
  for (const e of c.experience) {
    for (const b of e.bullets) {
      const weak = b.match(/^(worked on|responsible for|involved in|tasked with)\s+/i);
      if (weak && suggestions.length < 3) {
        const rest = b.slice(weak[0].length);
        suggestions.push({ section: "experience", original: b, proposed: `Contributed to ${rest}`, reason: "Opens with a clear verb. Add your own part if you can." });
      }
      if ((WEAK_START.test(b) || !/\d/.test(b)) && missing.length < 2) {
        missing.push({ section: "experience", question: `What changed because of this: “${b.slice(0, 90)}”?`, hint: "e.g. Load time fell by [N]%" });
      }
    }
  }
  for (const p of c.projects) {
    if (p.detail.split(/\s+/).length < 12 && missing.length < 3) {
      missing.unshift({ section: "projects", question: `What did your ${p.name || "project"} actually do?`, hint: "e.g. Monthly charts from [N] bank exports" });
    }
  }
  return { suggestions, missing: missing.slice(0, 3) };
}

export async function reviewResume(content: ResumeContent, facts: string[], targetRole?: string): Promise<{ suggestions: Suggestion[]; missing: MissingInfo[]; source: "ai" | "sample" }> {
  const { output, source } = await runJson({
    prompt: RESUME_REVIEW,
    tier: "analysis",
    // Contact details are not needed for coaching, so they are not sent.
    data: { targetRole: targetRole ?? null, facts, resume: { summary: content.summary, experience: content.experience, projects: content.projects, skills: content.skills, education: content.education } },
    schema: reviewSchema,
    sample: () => sampleReview(content),
  });
  const known = knownFacts(content, facts);
  let dropped = 0;
  const seen = new Set<string>();
  const suggestions = output.suggestions
    .filter((s) => {
      const ok = s.proposed.trim() !== s.original && !seen.has(s.original) && findLine(content, s.section, s.original) && findInventedFacts(s.proposed, known).length === 0;
      if (ok) seen.add(s.original);
      else dropped++;
      return ok;
    })
    .slice(0, 12)
    .map((s) => ({ id: newId(), section: s.section, original: s.original, proposed: s.proposed.trim().slice(0, 600), reason: s.reason.slice(0, 200), status: "open" as const }));
  if (dropped) logger.warn({ dropped, kept: suggestions.length }, "resume suggestions removed by the fact guard");
  return {
    suggestions,
    missing: output.missing.slice(0, 3).map((m) => ({ id: newId(), section: m.section, question: m.question.slice(0, 240), hint: m.hint.slice(0, 160), status: "open" as const })),
    source,
  };
}
