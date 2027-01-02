import type { Metadata } from "next";
import { PageHead } from "@/components/portal/page-head";
import { ResumeScreen } from "@/components/resume/resume-screen";
import { UploadResume } from "@/components/resume/upload-resume";
import { WaitForResume } from "@/components/resume/wait-for-resume";
import { Notice } from "@/components/ui/notice";
import { env } from "@/config/env";
import { requirePage } from "@/modules/auth/session";
import { findCreditCost } from "@/modules/credit/credit-costs";
import { getVersion, findLatestResume, findRunningUpload } from "@/modules/resume/resume.controller";

export const metadata: Metadata = { title: "Resume Guide" };

export default async function ResumePage() {
  const { candidateId } = await requirePage();
  const [pending, latest, cost] = await Promise.all([findRunningUpload(candidateId), findLatestResume(candidateId), findCreditCost("resume_analysis")]);
  if (pending?.status !== "processing" && latest) {
    const resume = await getVersion(candidateId, String(latest._id));
    if (resume) return <ResumeScreen candidateId={candidateId} resume={resume} />;
  }
  return (
    <>
      <PageHead title="Resume Guide">See a score for each section, fix weak lines, and keep every fact true.</PageHead>
      {pending?.status === "failed" && <Notice kind="error" className="mb-4">{pending.failure} Your credits are back.</Notice>}
      {pending?.status === "processing" ? <WaitForResume id={pending.id} /> : <UploadResume maxMb={env.RESUME_MAX_MB} cost={cost} />}
    </>
  );
}
