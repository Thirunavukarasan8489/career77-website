import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LiveInterview } from "@/components/interview/live-interview";
import { requirePage } from "@/server/auth/session";
import { getInterview } from "@/server/interview/service";
import { AppError } from "@/server/shared/errors";

export const metadata: Metadata = { title: "Live interview" };

export default async function LivePage({ params }: PageProps<"/interviews/[id]/live">) {
  const { userId } = await requirePage();
  const view = await getInterview(userId, (await params).id).catch((err) => {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  });
  if (view.reportId) redirect(`/reports/${view.reportId}`);
  if (view.status === "cancelled" || view.status === "failed") redirect("/interviews");
  return <LiveInterview initial={view} />;
}
