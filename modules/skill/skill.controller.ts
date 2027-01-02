import "server-only";
import { Report, type ReportDoc } from "@/modules/report/report.model";
import { findLatestResume } from "@/modules/resume/resume.controller";
import { getRoleSkills } from "./target-roles";

export type SkillRow = { name: string; value: number | null; onResume: boolean };

const same = (a: string, b: string) => {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x === y || x.includes(y) || y.includes(x);
};

/** Skill levels come only from interview reports. A skill that is just listed on the resume shows as not tested. */
export async function getSkillProgress(candidateId: string, role?: string): Promise<SkillRow[]> {
  const [reports, resume] = await Promise.all([
    Report.find({ candidateId, ...(role ? { role } : {}) }).sort({ createdAt: -1 }).limit(5).select("skills").lean<ReportDoc[]>(),
    findLatestResume(candidateId),
  ]);
  const scored = reports.flatMap((r) => r.skills);
  const names = [...getRoleSkills(role)];
  for (const s of scored) if (!names.some((n) => same(n, s.name))) names.push(s.name);
  const listed = resume?.content.skills ?? [];
  return names
    .map((name) => {
      const hit = scored.find((s) => same(s.name, name));
      return { name, value: hit ? Math.round(hit.score * 10) : null, onResume: listed.some((l) => same(l, name)) };
    })
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
}
