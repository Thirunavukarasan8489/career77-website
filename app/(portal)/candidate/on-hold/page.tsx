import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogOutButton } from "@/components/portal/account-actions";
import { ButtonLink } from "@/components/ui/button";
import { MessagePage } from "@/components/ui/message-page";
import contact from "@/content/contact.json";
import { candidatePath } from "@/lib/site";
import { isOnHold, requirePage } from "@/modules/auth/session";
import { findRunningInterview } from "@/modules/interview/interview.controller";

export const metadata: Metadata = { title: "Account on hold" };

/** All that a suspended candidate sees, or one whose account is going to be deleted. */
export default async function OnHoldPage() {
  const { candidateId, candidate } = await requirePage({ onboarded: false, allowOnHold: true });
  if (!isOnHold(candidate)) redirect(candidatePath("/dashboard"));
  const isLeaving = candidate.status === "deletion_requested";
  const interviewId = await findRunningInterview(candidateId);
  const mail = <a href={`mailto:${contact.supportEmail}`} className="font-semibold text-primary underline underline-offset-4">{contact.supportEmail}</a>;
  return (
    <MessagePage
      title={isLeaving ? "Your account will be deleted." : "Your account is on hold."}
      action={<>{interviewId && <ButtonLink href={candidatePath(`/interviews/${interviewId}/live`)} size="lg">Finish my interview</ButtonLink>}<LogOutButton variant={interviewId ? "outline" : "ink"} /></>}
    >
      {isLeaving ? <>If you want to keep it, write to {mail} as soon as you can.</> : <>You can’t start anything new for now. Write to {mail} and we’ll help you.</>}
      {interviewId && " You can still finish the interview that is running."}
    </MessagePage>
  );
}
