import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/portal/page-head";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatShortDate } from "@/lib/format";
import { requirePage } from "@/modules/auth/session";
import { listInterviews } from "@/modules/interview/interview.controller";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Interviews" };

const STATUS = { live: "In progress", processing: "Writing report", complete: "Report ready", failed: "Report failed, credits returned", cancelled: "Ended early, no charge" } as const;

export default async function InterviewsPage() {
  const { candidateId } = await requirePage();
  const rows = await listInterviews(candidateId);
  return (
    <>
      <PageHead title="Interviews" action={rows.length > 0 && <ButtonLink href={candidatePath("/interviews/new")} size="lg">Start an interview</ButtonLink>} />
      {rows.length === 0 ? (
        <EmptyState title="No interviews yet" action={<ButtonLink href={candidatePath("/interviews/new")} size="lg">Start an interview</ButtonLink>}>Six short rounds, one question at a time. You get a report at the end.</EmptyState>
      ) : (
        <Card className="rounded-hero px-4 py-3 sm:px-7">
          <ul>
            {rows.map((i) => {
              const href = i.status === "live" || i.status === "processing" ? candidatePath(`/interviews/${i.id}/live`) : i.reportId ? candidatePath(`/reports/${i.reportId}`) : null;
              const title = `${i.type === "hr" ? "HR round practice" : i.role} · ${i.mode === "voice" ? "Voice" : "Text"}`;
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-outline py-4 first:border-0">
                  <div>
                    <p className="text-[16px] font-semibold leading-6">{title}</p>
                    <p className="text-[13px] leading-6 text-text-var">{formatShortDate(i.at)} · {i.rounds} rounds{i.minutes ? ` · ${i.minutes} min` : ""} · {STATUS[i.status]}</p>
                  </div>
                  {href && <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">{i.status === "live" ? "Continue" : i.status === "processing" ? "Check progress" : "Read report"}<span className="sr-only">: {title}</span></Link>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
