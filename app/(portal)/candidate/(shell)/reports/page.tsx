import type { Metadata } from "next";
import { PageHead } from "@/components/portal/page-head";
import { ReportList } from "@/components/portal/report-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { candidatePath, SCORE_NOTE } from "@/lib/site";
import { requirePage } from "@/modules/auth/session";
import { listReports } from "@/modules/report/report.controller";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const { candidateId } = await requirePage();
  const rows = await listReports(candidateId);
  return (
    <>
      <PageHead title="Reports">{SCORE_NOTE}</PageHead>
      {rows.length ? <Card className="rounded-hero p-5 sm:px-8"><ReportList rows={rows} /></Card> : <EmptyState title="No reports yet" action={<ButtonLink href={candidatePath("/interviews/new")} size="lg">Start an interview</ButtonLink>}>Finish an interview and your report appears here, answer by answer.</EmptyState>}
    </>
  );
}
