import "server-only";
import { TrainingModule } from "./training-module.model";
import seed from "@/content/training.json";

export type Training = { slug: string; title: string; summary: string; minutes: number; skills: string[]; lessons: { title: string; body: string }[]; quiz: { q: string; options: string[]; answer: number; why: string }[] };

/** Lessons are owned by the admin side. The checked-in set is used until it has published some. */
export async function listTrainingModules(): Promise<Training[]> {
  const rows = await TrainingModule.find({ published: true }).lean();
  if (!rows.length) return seed;
  return rows.map((r) => ({
    slug: r.slug, title: r.title, summary: r.summary, minutes: r.minutes, skills: [...r.skills],
    lessons: r.lessons.map((l) => ({ title: l.title, body: l.body })),
    quiz: r.quiz.map((q) => ({ q: q.q, options: [...q.options], answer: q.answer, why: q.why })),
  }));
}

export async function getTrainingModule(slug: string): Promise<Training | null> {
  return (await listTrainingModules()).find((t) => t.slug === slug) ?? null;
}
