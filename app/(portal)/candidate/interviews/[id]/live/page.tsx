import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LiveInterview } from "@/components/interview/live-interview";
import { isOnHold, requirePage } from "@/modules/auth/session";
import { getInterview } from "@/modules/interview/interview.controller";
import { AppError } from "@/utils/errors";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Live interview" };

export default async function LivePage({ params }: PageProps<"/candidate/interviews/[id]/live">) {
  const { candidateId, candidate } = await requirePage({ allowOnHold: true });
  const view = await getInterview(candidateId, (await params).id).catch((err) => {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  });
  // A suspended candidate may finish this interview, and nothing else.
  if (isOnHold(candidate) && view.status !== "live") redirect(candidatePath("/on-hold"));
  if (view.reportId) redirect(candidatePath(`/reports/${view.reportId}`));
  if (view.status === "cancelled" || view.status === "failed") redirect(candidatePath("/interviews"));
  return <LiveInterview initial={view} />;
}
