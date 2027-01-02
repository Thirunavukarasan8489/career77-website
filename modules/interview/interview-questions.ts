import "server-only";
import bank from "@/content/question-bank.json";
import type { InterviewDoc, RoundKey } from "./interview.model";
import type { ResumeContent } from "@/modules/resume/resume-version.model";
import { askForText } from "@/modules/ai/ai-client";
import { INTERVIEW_QUESTION } from "@/modules/ai/prompts";
import { isAiReady } from "@/modules/ai/ai-models";
import { logger } from "@/config/logger";
import { ROUND_LABEL, type Step } from "./interview-rules";

/** A prepared question that has not been asked yet. Used without AI, and when an AI call fails mid-interview. */
export function getPreparedQuestion(round: RoundKey, followUp: boolean, role: string, asked: string[]): string {
  const technical = bank.technical as Record<string, string[]>;
  const pool = followUp ? bank.follow_up : round === "technical" ? (technical[role] ?? technical.default ?? []) : bank[round];
  return pool.find((q) => !asked.includes(q)) ?? pool[0] ?? "Tell me more about that.";
}

export async function* writeQuestion(i: Pick<InterviewDoc, "role" | "level" | "turns">, step: Extract<Step, { kind: "ask" }>, resume: ResumeContent | null): AsyncGenerator<string> {
  const asked = i.turns.map((t) => t.question);
  const fallback = getPreparedQuestion(step.round, step.followUp, i.role, asked);
  if (!isAiReady()) {
    yield fallback;
    return;
  }
  let sent = "";
  try {
    const parts = askForText({
      prompt: INTERVIEW_QUESTION,
      tier: "fast",
      data: {
        role: i.role, level: i.level, round: ROUND_LABEL[step.round], kind: step.followUp ? "follow_up" : "main", difficulty: step.difficulty, asked,
        lastAnswer: i.turns[i.turns.length - 1]?.answer?.slice(0, 4000) ?? null,
        resume: resume ? { summary: resume.summary, experience: resume.experience, projects: resume.projects, skills: resume.skills } : null,
      },
    });
    for await (const p of parts) {
      sent += p;
      yield p;
      if (sent.length > 600) break; // a question this long is a mistake; stop reading it out
    }
    if (sent.trim()) return;
  } catch (err) {
    logger.warn({ err }, "question generation failed, using a prepared question");
  }
  // A half-written question cannot be completed, so the screen is told to replace it.
  yield `\u0000${fallback}`;
}
