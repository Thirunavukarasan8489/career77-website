import "server-only";
import { isObjectId, op } from "@/config/database";
import { Report, type ReportDoc } from "@/modules/report/report.model";
import { Roadmap, type RoadmapDoc } from "./roadmap.model";
import { AppError, notFound } from "@/utils/errors";
import { getTrainingModule, listTrainingModules } from "@/modules/training/training.controller";

export type RoadmapItem = { slug: string; title: string; summary: string; minutes: number; reason: string; lessons: number; done: number; complete: boolean };

const matches = (skill: string, tags: string[]) => tags.some((t) => t.toLowerCase() === skill.toLowerCase() || t.toLowerCase().includes(skill.toLowerCase()) || skill.toLowerCase().includes(t.toLowerCase()));

export async function getRoadmap(candidateId: string): Promise<RoadmapItem[]> {
  const [doc, training] = await Promise.all([Roadmap.findOne({ candidateId }).lean<RoadmapDoc>(), listTrainingModules()]);
  return (doc?.modules ?? []).flatMap((m) => {
    const t = training.find((x) => x.slug === m.slug);
    return t ? [{ slug: t.slug, title: t.title, summary: t.summary, minutes: t.minutes, reason: m.reason, lessons: t.lessons.length, done: Math.min(m.lessonsDone.length, t.lessons.length), complete: Boolean(m.completedAt) }] : [];
  });
}

async function push(candidateId: string, slug: string, reason: string, reportId?: string): Promise<boolean> {
  await Roadmap.updateOne({ candidateId }, { $setOnInsert: { modules: [] } }, { upsert: true });
  const res = await Roadmap.updateOne({ candidateId, "modules.slug": op({ $ne: slug }) }, { $push: { modules: { slug, reason, reportId, lessonsDone: [], addedAt: new Date() } } });
  return res.modifiedCount === 1;
}

/** Adds a lesson for each weak skill in the report. Running it again adds nothing new. */
export async function addWeakSkills(candidateId: string, reportId: string): Promise<{ added: number; uncovered: string[] }> {
  const report = isObjectId(reportId) ? await Report.findOne({ _id: reportId, candidateId }).select("skills role").lean<ReportDoc>() : null;
  if (!report) throw notFound();
  const training = await listTrainingModules();
  let added = 0;
  const uncovered: string[] = [];
  for (const s of report.skills.filter((x) => x.score < 7)) {
    const t = training.find((x) => matches(s.name, x.skills));
    if (!t) uncovered.push(s.name);
    else if (await push(candidateId, t.slug, `${s.name} scored ${s.score.toFixed(1)} in your ${report.role} report`, reportId)) added++;
  }
  await Report.updateOne({ _id: reportId, candidateId }, { $set: { addedToRoadmapAt: new Date() } });
  return { added, uncovered };
}

export async function getModuleProgress(candidateId: string, slug: string) {
  const doc = await Roadmap.findOne({ candidateId }).lean<RoadmapDoc>();
  const m = doc?.modules.find((x) => x.slug === slug);
  return { inRoadmap: Boolean(m), lessonsDone: [...(m?.lessonsDone ?? [])], quizCorrect: m?.quizCorrect ?? null, complete: Boolean(m?.completedAt) };
}

export async function completeLesson(candidateId: string, slug: string, lesson: number): Promise<void> {
  const t = await getTrainingModule(slug);
  if (!t || !t.lessons[lesson]) throw notFound();
  await push(candidateId, slug, "You chose this lesson");
  await Roadmap.updateOne({ candidateId, "modules.slug": slug }, { $addToSet: { "modules.$.lessonsDone": lesson } });
}

/** Answers are marked on the server. The module is complete when every lesson is done and every answer is right. */
export async function submitQuiz(candidateId: string, slug: string, answers: number[]): Promise<{ correct: number; total: number; results: { right: boolean; why: string }[] }> {
  const t = await getTrainingModule(slug);
  if (!t) throw notFound();
  if (answers.length !== t.quiz.length) throw new AppError(400, "INCOMPLETE", "Answer every question first.");
  const results = t.quiz.map((q, i) => ({ right: q.answer === answers[i], why: q.why }));
  const correct = results.filter((r) => r.right).length;
  await push(candidateId, slug, "You chose this lesson");
  const done = (await getModuleProgress(candidateId, slug)).lessonsDone.length >= t.lessons.length && correct === t.quiz.length;
  await Roadmap.updateOne({ candidateId, "modules.slug": slug }, { $set: { "modules.$.quizCorrect": correct, ...(done ? { "modules.$.completedAt": new Date() } : {}) } });
  return { correct, total: t.quiz.length, results };
}
