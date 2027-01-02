import "server-only";
import type { CandidateDoc } from "./candidate.model";
import { findInterviewCosts } from "@/modules/credit/credit-costs";
import { getCreditBalance } from "@/modules/credit/credit.controller";
import { listReports } from "@/modules/report/report.controller";
import { isVoiceAvailable } from "@/modules/interview/interview.controller";
import { INTERVIEW_TYPES } from "@/modules/interview/interview-rules";
import { listNotifications } from "@/modules/notification/notification.controller";
import { listVersions } from "@/modules/resume/resume.controller";
import { getRoadmap } from "@/modules/roadmap/roadmap.controller";
import { getSkillProgress } from "@/modules/skill/skill.controller";
import { getCurrentPlan } from "@/modules/subscription/subscription.controller";
import { LEVELS } from "./candidate.schema";

const ORDINALS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

export async function getDashboard(candidate: CandidateDoc) {
  const candidateId = String(candidate._id);
  const role = candidate.targetRoleName ?? "";
  const voiceOpen = isVoiceAvailable();
  const [credits, plan, versions, reports, skills, roadmap, notifications, costs] = await Promise.all([
    getCreditBalance(candidateId), getCurrentPlan(candidateId), listVersions(candidateId), listReports(candidateId), getSkillProgress(candidateId, role || undefined),
    getRoadmap(candidateId), listNotifications(candidateId, 3), findInterviewCosts(voiceOpen ? "voice" : "text"),
  ]);
  const ready = versions.filter((v) => v.status === "ready");
  const latest = ready[0];
  const oldest = ready[ready.length - 1];
  const done = reports.filter((r) => r.role === role && r.type === "full").length;
  const nth = ORDINALS[done];

  return {
    headline: done === 0 ? `Ready for your first ${role} interview?` : nth ? `Ready for round ${nth} of ${role}?` : `Ready for another round of ${role}?`,
    facts: [
      latest ? `Resume v${latest.number}` : "No resume yet",
      LEVELS.find((l) => l.value === candidate.level)?.label ?? "Fresher",
      `${INTERVIEW_TYPES.full.durationMin} min · ${INTERVIEW_TYPES.full.rounds.length} rounds`,
      ...(costs.full ? [`Up to ${costs.full.total} credits`] : []),
    ],
    voiceOpen,
    credits: credits.available,
    plan,
    resume: latest && oldest ? { score: latest.score, number: latest.number, change: latest.id === oldest.id ? null : latest.score - oldest.score } : null,
    // A new candidate has nothing tested yet, so the card shows its empty text instead of a list of zeros.
    skills: skills.some((s) => s.value !== null) ? skills.slice(0, 5) : [],
    next: roadmap.find((m) => !m.complete) ?? null,
    reports: reports.slice(0, 3),
    notifications,
  };
}
