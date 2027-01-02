import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResumeScreen } from "@/components/resume/resume-screen";
import { requirePage } from "@/modules/auth/session";
import { getVersion } from "@/modules/resume/resume.controller";

export const metadata: Metadata = { title: "Resume Guide" };

export default async function ResumeVersionPage({ params }: PageProps<"/candidate/resume/[versionId]">) {
  const { candidateId } = await requirePage();
  const resume = await getVersion(candidateId, (await params).versionId);
  if (!resume) notFound();
  return <ResumeScreen candidateId={candidateId} resume={resume} />;
}
