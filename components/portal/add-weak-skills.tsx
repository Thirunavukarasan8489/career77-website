"use client";

import { useState, useTransition } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";
import { addWeakSkillsAction } from "@/modules/roadmap/roadmap.actions";
import { candidatePath } from "@/lib/site";

export function AddWeakSkills({ reportId, added }: { reportId: string; added: boolean }) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, start] = useTransition();
  const done = added || state?.ok;
  return (
    <div className="grid gap-2 lg:justify-items-end">
      {done
        ? <ButtonLink href={candidatePath("/roadmap")} variant="paper" size="xl">See my roadmap</ButtonLink>
        : <Button variant="paper" size="xl" className="max-sm:px-4" pending={pending} onClick={() => start(async () => setState(await addWeakSkillsAction(reportId)))}>{pending ? "Adding…" : "Add weak skills to my roadmap"}</Button>}
      <p aria-live="polite" className="max-w-[44ch] text-[14px] text-on-ink-var lg:text-right">{state?.message}</p>
    </div>
  );
}
