import { env } from "@/config/env";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { PageHead, SampleNote } from "@/components/portal/page-head";
import { findCreditCost } from "@/modules/credit/credit-costs";
import { listVersions, type ResumeView } from "@/modules/resume/resume.controller";
import { ROLES } from "@/modules/skill/target-roles";
import { ResumeGuide } from "./resume-guide";
import { RefreshUntilReady, ResumeTools } from "./resume-tools";
import { candidatePath } from "@/lib/site";

export async function ResumeScreen({ candidateId, resume }: { candidateId: string; resume: ResumeView }) {
  const [versions, reviewCost, tailorCost] = await Promise.all([listVersions(candidateId), findCreditCost("resume_analysis"), findCreditCost("resume_tailoring")]);
  const options = versions.filter((v) => v.status !== "failed" || v.id === resume.id);
  const ready = resume.status === "ready";
  return (
    <>
      <PageHead
        title={<>Resume Guide {ready && <span className="whitespace-nowrap text-primary">· {resume.score}</span>}</>}
        action={<ResumeTools versionId={resume.id} versions={options} roles={ROLES.map((r) => r.name)} formKey={crypto.randomUUID()} maxMb={env.RESUME_MAX_MB} reviewCost={reviewCost} tailorCost={tailorCost} />}
      />
      {resume.status === "processing" && <RefreshUntilReady />}
      {resume.status === "failed" && <EmptyState title="We couldn’t finish this review" action={<ButtonLink href={candidatePath("/resume")}>Go to your latest version</ButtonLink>}>{resume.failure} Your credits are back.</EmptyState>}
      {ready && <SampleNote source={resume.source} />}
      {ready && <ResumeGuide key={resume.id} resume={resume} />}
    </>
  );
}
