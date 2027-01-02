import type { Metadata } from "next";
import { ModuleCard } from "@/components/portal/module-card";
import { PageHead } from "@/components/portal/page-head";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { requirePage } from "@/modules/auth/session";
import { getRoadmap } from "@/modules/roadmap/roadmap.controller";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Roadmap" };

export default async function RoadmapPage() {
  const { candidateId } = await requirePage();
  const items = (await getRoadmap(candidateId)).sort((a, b) => Number(a.complete) - Number(b.complete));
  return (
    <>
      <PageHead title="Your roadmap" action={<ButtonLink href={candidatePath("/training")} variant="outline">All lessons</ButtonLink>}>Short lessons picked from your interview reports.</PageHead>
      {items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => <ModuleCard key={m.slug} slug={m.slug} title={m.title} text={m.reason} meta={m.complete ? "Complete" : `${m.done} of ${m.lessons} lessons · ${m.minutes} min`} lessons={m.lessons} done={m.done} complete={m.complete} />)}
        </ul>
      ) : (
        <EmptyState title="Your roadmap is empty" action={<ButtonLink href={candidatePath("/training")} size="lg">See all lessons</ButtonLink>}>Open a report and choose “Add weak skills to my roadmap”, or start any lesson yourself.</EmptyState>
      )}
    </>
  );
}
