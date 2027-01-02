import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrainingModule } from "@/components/portal/training-module";
import { requirePage } from "@/modules/auth/session";
import { getModuleProgress } from "@/modules/roadmap/roadmap.controller";
import { getTrainingModule } from "@/modules/training/training.controller";

export const metadata: Metadata = { title: "Lesson" };

export default async function TrainingModulePage({ params }: PageProps<"/candidate/training/[moduleId]">) {
  const { candidateId } = await requirePage();
  const slug = (await params).moduleId;
  const t = await getTrainingModule(slug);
  if (!t) notFound();
  const progress = await getModuleProgress(candidateId, slug);
  // The right answers stay on the server until the candidate has answered.
  return <TrainingModule slug={t.slug} title={t.title} summary={t.summary} lessons={t.lessons} quiz={t.quiz.map(({ q, options }) => ({ q, options }))} done={progress.lessonsDone} complete={progress.complete} />;
}
