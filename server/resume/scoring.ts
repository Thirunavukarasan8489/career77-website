import "server-only";
import type { MissingInfo, ResumeContent, SectionKey, Suggestion } from "@/db/models/resumeVersion";

/**
 * Section scores come from fixed, explainable rules, not from the model. The same resume always gets the same score,
 * and it changes as soon as the candidate accepts an edit.
 */
export const WEAK_START = /^(worked on|helped|responsible for|involved in|assisted|did|made|was part of|handled|tasked with|participated in)\b/i;
const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function lineQuality(line: string): number {
  let s = 55;
  if (!WEAK_START.test(line.trim())) s += 18;
  const n = words(line);
  if (n >= 8 && n <= 32) s += 12;
  if (n < 5) s -= 15;
  if (/\d/.test(line)) s += 10;
  if (/\b(?:using|with|in|via|by)\s+\p{Lu}/u.test(line)) s += 5;
  return s;
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function scoreSections(c: ResumeContent, roleSkills: string[] = []): Record<SectionKey, number> {
  const sw = words(c.summary);
  const summary = sw === 0 ? 0 : 50 + (sw >= 8 ? 14 : 0) + (sw >= 15 && sw <= 60 ? 16 : 0) + (/\d/.test(c.summary) ? 10 : 0);
  const bullets = c.experience.flatMap((e) => e.bullets);
  const experience = c.experience.length === 0 ? 0 : bullets.length ? avg(bullets.map(lineQuality)) + Math.min(8, bullets.length * 2) - 6 : 35;
  const projects = c.projects.length === 0 ? 0 : avg(c.projects.map((p) => 30 + Math.min(40, words(p.detail) * 3) + (/\d/.test(p.detail) ? 12 : 0) + (/\p{Lu}\w/u.test(p.detail) ? 8 : 0)));
  const have = new Set(c.skills.map((s) => s.toLowerCase()));
  const match = roleSkills.length ? roleSkills.filter((s) => [...have].some((h) => h.includes(s.toLowerCase()) || s.toLowerCase().includes(h))).length / roleSkills.length : 0.5;
  const skills = c.skills.length === 0 ? 0 : 45 + Math.min(30, c.skills.length * 5) + match * 25;
  const education = c.education.length === 0 ? 0 : 70 + (c.education.some((e) => /\b(19|20)\d{2}\b/.test(e)) ? 20 : 0);
  return { summary: clamp(summary), experience: clamp(experience), projects: clamp(projects), skills: clamp(skills), education: clamp(education) };
}

const WEIGHTS: Record<SectionKey, number> = { summary: 0.15, experience: 0.35, projects: 0.2, skills: 0.2, education: 0.1 };

export function overallScore(sections: Record<SectionKey, number>): number {
  return clamp((Object.keys(WEIGHTS) as SectionKey[]).reduce((t, k) => t + sections[k] * WEIGHTS[k], 0));
}

export function sectionNote(key: SectionKey, score: number, suggestions: Suggestion[], missing: MissingInfo[]): string {
  const open = suggestions.filter((s) => s.section === key && s.status === "open").length;
  if (open) return `${open} suggestion${open === 1 ? "" : "s"}`;
  if (missing.some((m) => m.section === key && m.status === "open")) return "Needs your input";
  if (score === 0) return "Not on your resume";
  return score >= 70 ? "Looks good" : "Could say more";
}
