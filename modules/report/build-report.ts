import "server-only";
import { z } from "zod";
import type { InterviewDoc, RoundKey, Turn } from "@/modules/interview/interview.model";
import type { ReportDoc, ReportItem } from "@/modules/report/report.model";
import { askForJson } from "@/modules/ai/ai-client";
import { INTERVIEW_REPORT } from "@/modules/ai/prompts";
import { getRoleSkills } from "@/modules/skill/target-roles";
import { isVagueAnswer, ROUND_LABEL } from "@/modules/interview/interview-rules";

const outSchema = z.object({
  headline: z.string(),
  answers: z.array(z.object({ title: z.string(), score: z.number(), worked: z.string(), strengthen: z.string(), sample: z.string(), missing: z.array(z.string()) })),
  skills: z.array(z.object({ name: z.string(), score: z.number() })),
});
type Out = z.infer<typeof outSchema>;

const FILLERS = ["basically", "actually", "like", "you know", "so yeah", "sort of", "kind of", "um", "uh", "literally"];
const half = (n: number) => Math.round(Math.min(10, Math.max(0, n)) * 2) / 2;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const one = (n: number) => Math.round(n * 10) / 10;

type Group = { round: RoundKey; question: string; answer: string };

/** A main question and its follow-ups are judged as one answer. */
export function groupAnswers(turns: Turn[]): Group[] {
  const out: Group[] = [];
  for (const t of turns) {
    if (t.answer === undefined) continue;
    const last = out[out.length - 1];
    if (t.followUp && last?.round === t.round) last.answer += `\n\n${t.question}\n${t.answer}`;
    else out.push({ round: t.round, question: t.question, answer: t.answer });
  }
  return out;
}

/** Counted by the app from the answers, not estimated by the model. */
export function measureAnswers(turns: Turn[]): ReportDoc["metrics"] {
  const answered = turns.filter((t) => t.answer !== undefined);
  const text = answered.map((t) => t.answer ?? "").join(" \n ").toLowerCase();
  const words = text.split(/\s+/).filter(Boolean).length;
  const counts = FILLERS.map((f) => ({ f, n: (text.match(new RegExp(`\\b${f}\\b`, "g")) ?? []).length })).filter((c) => c.f !== "like" || c.n > 3);
  const top = [...counts].sort((a, b) => b.n - a.n)[0];
  const spoken = answered.filter((t) => t.spoken && t.answeredAt);
  const minutes = spoken.reduce((s, t) => s + ((t.answeredAt?.getTime() ?? 0) - t.askedAt.getTime()) / 60_000, 0);
  const spokenWords = spoken.reduce((s, t) => s + (t.answer ?? "").split(/\s+/).filter(Boolean).length, 0);
  return {
    wpm: minutes > 0.5 ? Math.round(spokenWords / minutes) : null,
    words,
    fillers: counts.reduce((s, c) => s + c.n, 0),
    topFiller: top && top.n > 0 ? top.f : null,
    topFillerCount: top?.n ?? 0,
  };
}

/** Length and structure rules for development without an AI key. The report says that no AI was used. */
function sampleReport(groups: Group[], skills: string[]): Out {
  const answers = groups.map((g) => {
    const n = g.answer.split(/\s+/).length;
    const vague = isVagueAnswer(g.answer);
    return {
      title: ROUND_LABEL[g.round],
      score: half(3 + Math.min(3, n / 30) + (vague ? 0 : 1.5)),
      worked: vague ? "You answered the question directly." : "You gave a structured answer with some detail.",
      strengthen: vague ? "Add one real example and explain your own part in it." : "Finish with what changed and what you learned.",
      sample: "In [your project], the problem was [the problem]. I did [your action] because [your reason]. After that, [your result].",
      missing: vague ? ["Specific example", "Your own part"] : ["Result"],
    };
  });
  return { headline: "Good start. Add more specific detail.", answers, skills: skills.slice(0, 4).map((name, i) => ({ name, score: half(mean(answers.map((a) => a.score)) - 1 + i * 0.5) })) };
}

export async function buildReport(i: InterviewDoc): Promise<Omit<ReportDoc, "_id" | "createdAt" | "addedToRoadmapAt">> {
  const groups = groupAnswers(i.turns);
  const skills = getRoleSkills(i.role);
  const { output, source } = await askForJson({
    prompt: INTERVIEW_REPORT,
    tier: "analysis",
    data: { role: i.role, level: i.level, roleSkills: skills, answers: groups.map((g) => ({ round: ROUND_LABEL[g.round], question: g.question, answer: g.answer })) },
    schema: outSchema,
    sample: () => sampleReport(groups, skills.length ? skills : ["Clear communication", "Problem-solving"]),
  });
  if (output.answers.length !== groups.length) throw new Error("report does not cover every answer");

  const items: ReportItem[] = groups.map((g, n) => {
    const a = output.answers[n];
    if (!a) throw new Error("report does not cover every answer");
    return { n: n + 1, ...g, title: a.title.slice(0, 60), score: half(a.score), worked: a.worked, strengthen: a.strengthen, sample: a.sample, missing: a.missing.slice(0, 3).map((m) => m.slice(0, 60)) };
  });
  // Totals are worked out here from the answer scores, so they always add up.
  const rounds = i.rounds.flatMap((key) => {
    const s = items.filter((x) => x.round === key).map((x) => x.score);
    return s.length ? [{ key, score: one(mean(s)) }] : [];
  });
  return {
    candidateId: i.candidateId, interviewId: i._id, role: i.role, mode: i.mode, type: i.type,
    durationMin: Math.max(1, Math.round(((i.endedAt ?? new Date()).getTime() - i.startedAt.getTime() - i.pausedMs) / 60_000)),
    overall: one(mean(items.map((x) => x.score))),
    headline: output.headline.slice(0, 120),
    rounds, items, metrics: measureAnswers(i.turns),
    skills: output.skills.slice(0, 5).map((s) => ({ name: s.name.slice(0, 40), score: one(Math.min(10, Math.max(0, s.score))) })).sort((a, b) => a.score - b.score),
    source,
  };
}
