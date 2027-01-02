import type { Metadata } from "next";
import { StartInterview } from "@/components/interview/start-interview";
import { PageHead } from "@/components/portal/page-head";
import { requirePage } from "@/modules/auth/session";
import { findInterviewCosts } from "@/modules/credit/credit-costs";
import { getConsents } from "@/modules/candidate/candidate-consent";
import { getCreditBalance } from "@/modules/credit/credit.controller";
import { isVoiceAvailable } from "@/modules/interview/interview.controller";
import { findLatestResume } from "@/modules/resume/resume.controller";
import { ROLES } from "@/modules/skill/target-roles";

export const metadata: Metadata = { title: "Start an interview" };

export default async function NewInterviewPage({ searchParams }: PageProps<"/candidate/interviews/new">) {
  const { candidateId, candidate } = await requirePage();
  const [{ mode }, consents, credits, text, voice, resume] = await Promise.all([
    searchParams, getConsents(candidateId), getCreditBalance(candidateId), findInterviewCosts("text"), findInterviewCosts("voice"), findLatestResume(candidateId),
  ]);
  const isVoiceOpen = isVoiceAvailable();
  return (
    <>
      <PageHead title="Start an interview">One question at a time. You can pause, switch to text or end whenever you like.</PageHead>
      <StartInterview
        roles={ROLES.map((r) => r.name)}
        role={candidate.targetRoleName ?? ""}
        level={candidate.level ?? "fresher"}
        mode={mode === "voice" && isVoiceOpen ? "voice" : "text"}
        isVoiceOpen={isVoiceOpen}
        costs={{ text: { full: text.full?.total ?? null, hr: text.hr?.total ?? null }, voice: { full: voice.full?.total ?? null, hr: voice.hr?.total ?? null } }}
        credits={credits.available}
        aiConsent={consents.ai}
        resumeNumber={resume?.number ?? null}
      />
    </>
  );
}
