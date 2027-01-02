import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LiveInterview } from "@/components/interview/live-interview";
import { requirePage } from "@/modules/auth/session";
import { getInterview } from "@/modules/interview/interview.controller";
import { AppError } from "@/utils/errors";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Live interview" };

export default async function LivePage({ params }: PageProps<"/candidate/interviews/[id]/live">) {
  const { userId } = await requirePage();
  const view = await getInterview(userId, (await params).id).catch((err) => {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  });
  if (view.reportId) redirect(candidatePath(`/reports/${view.reportId}`));
  if (view.status === "cancelled" || view.status === "failed") redirect(candidatePath("/interviews"));
  return <LiveInterview initial={view} />;
}
