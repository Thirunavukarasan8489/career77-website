import type { Metadata } from "next";
import { StartInterview } from "@/components/interview/start-interview";
import { PageHead } from "@/components/portal/page-head";
import { requirePage } from "@/server/auth/session";
import { getConsents } from "@/server/candidate/consent";
import { getBalance } from "@/server/credits/service";
import { voiceAvailable } from "@/server/interview/service";
import { latestReady } from "@/server/resume/service";
import { ROLES } from "@/server/skills/roles";
import { findCost } from "@/server/subscription/plans";
import { getSubscription } from "@/server/subscription/service";

export const metadata: Metadata = { title: "Start an interview" };

export default async function NewInterviewPage({ searchParams }: PageProps<"/interviews/new">) {
  const { userId, user } = await requirePage();
  const [{ mode }, consents, credits, sub, text, voice, resume] = await Promise.all([
    searchParams, getConsents(userId), getBalance(userId), getSubscription(userId), findCost("interview_text"), findCost("interview_voice"), latestReady(userId),
  ]);
  const voiceState = !voiceAvailable() ? "soon" : sub.plan.voice ? "open" : "plan";
  return (
    <>
      <PageHead title="Start an interview">One question at a time. You can pause, switch to text or end whenever you like.</PageHead>
      <StartInterview
        roles={ROLES.map((r) => r.name)}
        role={user.targetRole ?? ""}
        level={user.level ?? "fresher"}
        mode={mode === "voice" && voiceState === "open" ? "voice" : "text"}
        voice={voiceState}
        costs={{ text, voice }}
        credits={credits}
        aiConsent={consents.ai}
        resumeNumber={resume?.number ?? null}
      />
    </>
  );
}
