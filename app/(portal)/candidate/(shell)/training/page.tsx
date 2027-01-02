import type { Metadata } from "next";
import { ModuleCard } from "@/components/portal/module-card";
import { PageHead } from "@/components/portal/page-head";
import { requirePage } from "@/modules/auth/session";
import { getRoadmap } from "@/modules/roadmap/roadmap.controller";
import { listTrainingModules } from "@/modules/training/training.controller";

export const metadata: Metadata = { title: "Training" };

export default async function TrainingPage() {
  const { candidateId } = await requirePage();
  const [training, roadmap] = await Promise.all([listTrainingModules(), getRoadmap(candidateId)]);
  return (
    <>
      <PageHead title="Training">Pick a lesson. Starting one adds it to your roadmap.</PageHead>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {training.map((t) => {
          const mine = roadmap.find((m) => m.slug === t.slug);
          return <ModuleCard key={t.slug} slug={t.slug} title={t.title} text={t.summary} meta={`${t.lessons.length} lessons · ${t.minutes} min`} lessons={t.lessons.length} done={mine?.done ?? 0} complete={mine?.complete ?? false} />;
        })}
      </ul>
    </>
  );
}
