"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireAction } from "@/modules/auth/session";
import { runAction } from "@/middleware/action-wrapper";
import { addWeakSkills, completeLesson, submitQuiz } from "./roadmap.controller";
import { candidatePath } from "@/lib/site";

const slugSchema = z.string().regex(/^[a-z0-9-]{2,60}$/);

export async function addWeakSkillsAction(reportId: string): Promise<ActionState> {
  return runAction(async () => {
    const { candidateId } = await requireAction();
    const { added, uncovered } = await addWeakSkills(candidateId, z.string().max(24).parse(reportId));
    revalidatePath(candidatePath("/reports"), "layout");
    revalidatePath(candidatePath("/roadmap"));
    const first = added ? `${added} lesson${added === 1 ? "" : "s"} added to your roadmap.` : "Your roadmap already covers these skills.";
    return { ok: true, message: uncovered.length ? `${added ? first : ""} No lesson yet for ${uncovered.join(", ")}.`.trim() : first };
  });
}

export async function completeLessonAction(slug: string, lesson: number): Promise<ActionState> {
  return runAction(async () => {
    const { candidateId } = await requireAction();
    await completeLesson(candidateId, slugSchema.parse(slug), z.number().int().min(0).max(50).parse(lesson));
    revalidatePath(candidatePath(`/training/${slug}`));
    return { ok: true };
  });
}

export type QuizState = { correct: number; total: number; results: { right: boolean; why: string }[]; error?: string } | null;

export async function submitQuizAction(slug: string, answers: number[]): Promise<QuizState> {
  let out: QuizState = null;
  const state = await runAction(async () => {
    const { candidateId } = await requireAction();
    out = await submitQuiz(candidateId, slugSchema.parse(slug), z.array(z.number().int().min(0).max(10)).max(30).parse(answers));
    revalidatePath(candidatePath(`/training/${slug}`));
    return { ok: true };
  });
  return out ?? { correct: 0, total: 0, results: [], error: state && !state.ok ? (state.message ?? "Please try again.") : "Please try again." };
}
