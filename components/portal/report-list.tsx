import Link from "next/link";
import { formatShortDate } from "@/lib/format";
import type { ReportRow } from "@/modules/report/report.controller";
import { candidatePath } from "@/lib/site";

export function ReportList({ rows }: { rows: ReportRow[] }) {
  return (
    <ul className="grid gap-1">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={candidatePath(`/reports/${r.id}`)} className="-mx-1 grid grid-cols-[76px_1fr] items-center gap-x-1 gap-y-3 rounded-input px-2 py-3 hover:bg-surface sm:grid-cols-[76px_1fr_auto]">
            <span className="title text-[34px] leading-10 text-primary">{r.overall.toFixed(1)}</span>
            <span>
              <span className="block text-[16px] font-semibold leading-6 text-text">{r.type === "hr" ? "HR round practice" : r.role} · {r.mode === "voice" ? "Voice" : "Text"}</span>
              <span className="block text-[13px] leading-6 text-text-var">{formatShortDate(r.at)} · {r.rounds} round{r.rounds === 1 ? "" : "s"} · {r.minutes} min</span>
            </span>
            <span className="col-span-2 w-fit rounded-chip border-[1.5px] border-outline px-3 py-1.5 text-[13px] font-semibold leading-5 text-text-soft sm:col-span-1">{r.tag}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
