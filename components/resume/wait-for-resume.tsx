"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { candidatePath } from "@/lib/site";

/** Asks for the status every two seconds until the review is finished. */
export function WaitForResume({ id, onFailed }: { id: string; onFailed?: (message: string) => void }) {
  const router = useRouter();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    let stop = false;
    const began = Date.now();
    const tick = async () => {
      if (stop) return;
      const res = await api<{ status: string; failure: string | null }>(`/resumes/${id}`).catch(() => null);
      if (stop) return;
      if (res?.status === "ready") return router.push(candidatePath("/resume")), router.refresh();
      if (res?.status === "failed") {
        if (onFailed) onFailed(`${res.failure ?? "We couldn't read your resume."} Your credits are back.`);
        else router.refresh();
        return;
      }
      if (Date.now() - began > 60_000) setSlow(true);
      timer = setTimeout(tick, 2000);
    };
    let timer = setTimeout(tick, 1200);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id, onFailed, router]);
  return (
    <div role="status" className="rounded-hero bg-card px-6 py-14 text-center shadow-card">
      <span aria-hidden="true" className="mx-auto block size-12 animate-spin rounded-full border-4 border-muted border-t-primary" />
      <p className="title mt-5 text-[24px]">Reading your resume</p>
      <p className="mx-auto mt-2 max-w-[44ch] text-text-var">{slow ? "This is taking longer than usual. You can leave this page. We’ll notify you when it’s ready." : "This usually takes less than a minute. You can leave this page."}</p>
    </div>
  );
}
