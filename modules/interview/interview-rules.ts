import "server-only";
import type { InterviewDoc, RoundKey, Turn } from "./interview.model";

/**
 * The interview is run here, not by the model. These functions are pure: they decide the round, whether to follow up,
 * how hard the next question is, and when to stop. The model only words the question.
 */
export const ROUND_LABEL: Record<RoundKey, string> = {
  introduction: "Introduction",
  resume: "Resume deep-dive",
  technical: "Technical",
  problem: "Problem-solving",
  behavioural: "Behavioural",
  final: "Final",
};

export const INTERVIEW_TYPES = {
  full: { rounds: ["introduction", "resume", "technical", "problem", "behavioural", "final"] as RoundKey[], durationMin: 30 },
  hr: { rounds: ["behavioural", "final"] as RoundKey[], durationMin: 12 },
} as const;

const FOLLOW_UPS: Record<RoundKey, number> = { introduction: 0, resume: 1, technical: 1, problem: 1, behavioural: 1, final: 0 };
/** Keep this much time for the last round. */
const FINAL_RESERVE_MS = 2 * 60_000;

type State = Pick<InterviewDoc, "rounds" | "turns" | "startedAt" | "durationMin" | "pausedAt" | "pausedMs">;
export type Step = { kind: "ask"; round: RoundKey; followUp: boolean; difficulty: "same" | "harder" } | { kind: "finish"; reason: "completed" | "time_up" };

export function getTimeLeftMs(s: State, now: Date): number {
  const paused = s.pausedMs + (s.pausedAt ? now.getTime() - s.pausedAt.getTime() : 0);
  return Math.max(0, s.startedAt.getTime() + s.durationMin * 60_000 + paused - now.getTime());
}

/** A short or general answer gets a follow-up. */
export function isVagueAnswer(answer: string): boolean {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  if (words.length < 30) return true;
  const concrete = /\d|\b(?:because|so that|for example|for instance|first|then|instead|after that|as a result)\b/i.test(answer);
  return words.length < 60 && !concrete;
}

export function getNextStep(s: State, now: Date): Step {
  const last = s.turns[s.turns.length - 1];
  const finalRound = s.rounds[s.rounds.length - 1];
  if (!last || !finalRound) return { kind: "ask", round: s.rounds[0] ?? "introduction", followUp: false, difficulty: "same" };

  const left = getTimeLeftMs(s, now);
  if (left <= 0) return { kind: "finish", reason: "time_up" };
  if (last.round === finalRound) return { kind: "finish", reason: "completed" };
  const vague = isVagueAnswer(last.answer ?? "");
  const harder = vague ? "same" : "harder";
  if (left <= FINAL_RESERVE_MS) return { kind: "ask", round: finalRound, followUp: false, difficulty: "same" };

  const used = s.turns.filter((t) => t.round === last.round && t.followUp).length;
  if (vague && used < FOLLOW_UPS[last.round]) return { kind: "ask", round: last.round, followUp: true, difficulty: "same" };

  const next = s.rounds[s.rounds.indexOf(last.round) + 1];
  return next ? { kind: "ask", round: next, followUp: false, difficulty: harder } : { kind: "finish", reason: "completed" };
}

/** Only rounds with an answer are paid. */
export function countAnsweredRounds(turns: Turn[]): number {
  return new Set(turns.filter((t) => t.answer !== undefined).map((t) => t.round)).size;
}

export function getOpenTurn(turns: Turn[]): Turn | undefined {
  const last = turns[turns.length - 1];
  return last && last.answer === undefined ? last : undefined;
}
