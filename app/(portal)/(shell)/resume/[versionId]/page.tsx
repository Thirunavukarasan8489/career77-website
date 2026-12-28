import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResumeScreen } from "@/components/resume/resume-screen";
import { requirePage } from "@/server/auth/session";
import { getVersion } from "@/server/resume/service";

export const metadata: Metadata = { title: "Resume Guide" };

export default async function ResumeVersionPage({ params }: PageProps<"/resume/[versionId]">) {
  const { userId } = await requirePage();
  const resume = await getVersion(userId, (await params).versionId);
  if (!resume) notFound();
  return <ResumeScreen userId={userId} resume={resume} />;
}
