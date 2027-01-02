import "server-only";
import { isObjectId } from "@/config/database";
import { Report, type ReportDoc } from "./report.model";
import { notFound } from "@/utils/errors";
import { ROUND_LABEL } from "@/modules/interview/interview-engine";

const SHORT = { introduction: "Intro", resume: "Resume", technical: "Tech", problem: "Problem", behavioural: "Behav.", final: "Final" } as const;

export async function getReport(candidateId: string, id: string) {
  const r = isObjectId(id) ? await Report.findOne({ _id: id, candidateId }).lean<ReportDoc>() : null;
  if (!r) throw notFound();
  return {
    id: String(r._id), role: r.role, mode: r.mode, at: r.createdAt.toISOString(), minutes: r.durationMin, overall: r.overall, headline: r.headline, source: r.source,
    rounds: r.rounds.map((x) => ({ key: x.key, label: SHORT[x.key], score: x.score })),
    items: r.items.map((x) => ({ n: x.n, round: ROUND_LABEL[x.round], title: x.title, question: x.question, answer: x.answer, score: x.score, worked: x.worked, strengthen: x.strengthen, sample: x.sample, missing: [...x.missing] })),
    metrics: { wpm: r.metrics.wpm ?? null, words: r.metrics.words, fillers: r.metrics.fillers, topFiller: r.metrics.topFiller ?? null, topFillerCount: r.metrics.topFillerCount },
    skills: r.skills.map((s) => ({ name: s.name, score: s.score })),
    addedToRoadmap: Boolean(r.addedToRoadmapAt),
  };
}
export type ReportView = Awaited<ReturnType<typeof getReport>>;

export type ReportRow = { id: string; role: string; mode: "text" | "voice"; type: "full" | "hr"; at: string; rounds: number; minutes: number; overall: number; tag: string };

/** Newest first. The tag compares each report with the one before it for the same role. */
export async function listReports(candidateId: string, limit = 50): Promise<ReportRow[]> {
  const rows = await Report.find({ candidateId }).sort({ createdAt: -1 }).limit(limit + 20).select("role mode type createdAt rounds durationMin overall").lean<ReportDoc[]>();
  return rows.slice(0, limit).map((r, i) => {
    const prev = rows.slice(i + 1).find((p) => p.role === r.role && p.type === r.type);
    const diff = prev ? Math.round((r.overall - prev.overall) * 10) / 10 : 0;
    const tag = r.type === "hr" ? "Behavioural" : prev ? (diff === 0 ? "Same as last" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`) : "First session";
    return { id: String(r._id), role: r.role, mode: r.mode, type: r.type, at: r.createdAt.toISOString(), rounds: r.rounds.length, minutes: r.durationMin, overall: r.overall, tag };
  });
}
