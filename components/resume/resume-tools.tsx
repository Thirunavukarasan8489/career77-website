"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { api, errorText } from "@/lib/api-client";
import { tailorAction } from "@/modules/resume/resume.actions";
import { UploadResume } from "./upload-resume";
import { candidatePath } from "@/lib/site";

type Pdf = { status: "none" | "processing" | "ready" | "failed"; url?: string; message?: string | null };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ResumeTools({ versionId, versions, roles, formKey, maxMb, reviewCost, tailorCost }: { versionId: string; versions: { id: string; number: number; label: string }[]; roles: string[]; formKey: string; maxMb: number; reviewCost: number | null; tailorCost: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function exportPdf() {
    setBusy(true);
    setError("");
    try {
      let pdf = await api<Pdf>(`/resumes/${versionId}/pdf`, { method: "POST" });
      for (let i = 0; pdf.status === "processing" && i < 40; i++) {
        await wait(1000);
        pdf = await api<Pdf>(`/resumes/${versionId}/pdf`);
      }
      if (pdf.status === "ready" && pdf.url) window.location.assign(pdf.url);
      else setError(pdf.message ?? "The PDF isn't ready yet. Please try again in a minute.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2 sm:justify-items-end">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Resume version" value={versionId} onChange={(e) => router.push(candidatePath(`/resume/${e.target.value}`))} className="h-12 max-w-[302px] cursor-pointer truncate rounded-chip bg-card px-5 text-[15px] font-semibold text-text shadow-card">
          {versions.map((v) => <option key={v.id} value={v.id}>v{v.number} · {v.label}</option>)}
        </select>
        <Button className="min-h-12" pending={busy} onClick={exportPdf}>{busy ? "Making PDF…" : "Export PDF"}</Button>
        <Button variant="outline" className="min-h-12" onClick={() => setOpen(true)}>New version</Button>
      </div>
      <div aria-live="polite">{error && <Notice kind="error">{error}</Notice>}</div>
      <Sheet open={open} onClose={() => setOpen(false)} title="New version">
        <Tailor roles={roles} formKey={formKey} cost={tailorCost} />
        <p className="eyebrow my-5 text-text-var">Or upload a new file</p>
        <UploadResume maxMb={maxMb} cost={reviewCost} />
      </Sheet>
    </div>
  );
}

function Tailor({ roles, formKey, cost }: { roles: string[]; formKey: string; cost: number | null }) {
  const [state, action, pending] = useActionState(tailorAction, null);
  const error = state && !state.ok ? (state.fields?.role?.[0] ?? state.message) : undefined;
  return (
    <form action={action} noValidate>
      <input type="hidden" name="key" value={formKey} />
      <TextField id="tailor-role" name="role" label="Tailor for a role" list="tailor-roles" placeholder="Frontend Developer" maxLength={60} autoComplete="off" error={error} hint={cost === null ? "This tool isn’t open yet. Please check back soon." : `Keeps your facts and reviews them for this role. Uses ${cost} credits.`} />
      <datalist id="tailor-roles">{roles.map((r) => <option key={r} value={r} />)}</datalist>
      <Button type="submit" pending={pending} disabled={cost === null} className="mt-4">{pending ? "Starting…" : "Make this version"}</Button>
    </form>
  );
}

/** For a tailored version that is still being reviewed: reloads the page until it is done. */
export function RefreshUntilReady() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [router]);
  return (
    <div role="status" className="rounded-hero bg-card px-6 py-14 text-center shadow-card">
      <span aria-hidden="true" className="mx-auto block size-12 animate-spin rounded-full border-4 border-muted border-t-primary" />
      <p className="title mt-5 text-[24px]">Reviewing this version</p>
      <p className="mt-2 text-text-var">You can leave this page. We’ll notify you when it’s ready.</p>
    </div>
  );
}
