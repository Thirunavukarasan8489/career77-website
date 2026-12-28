import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrainingModule } from "@/components/portal/training-module";
import { requirePage } from "@/server/auth/session";
import { getModuleProgress } from "@/server/roadmap/service";
import { getTraining } from "@/server/training/service";

export const metadata: Metadata = { title: "Lesson" };

export default async function TrainingModulePage({ params }: PageProps<"/training/[moduleId]">) {
  const { userId } = await requirePage();
  const slug = (await params).moduleId;
  const t = await getTraining(slug);
  if (!t) notFound();
  const progress = await getModuleProgress(userId, slug);
  // The right answers stay on the server until the candidate has answered.
  return <TrainingModule slug={t.slug} title={t.title} summary={t.summary} lessons={t.lessons} quiz={t.quiz.map(({ q, options }) => ({ q, options }))} done={progress.lessonsDone} complete={progress.complete} />;
}
