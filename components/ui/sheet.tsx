"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/class-names";
import { CloseIcon } from "./icons";

/** A modal built on <dialog>, so focus trapping, Esc and the backdrop come from the browser. Bottom sheet on phones, centred card above. */
export function Sheet({ open, onClose, title, children, className }: { open: boolean; onClose: () => void; title: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        "m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-panel bg-card p-0 text-text shadow-lift backdrop:bg-black/50 open:animate-sheet",
        "sm:m-auto sm:max-w-[560px] sm:rounded-panel",
        className,
      )}
    >
      {open && (
        <div className="px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-5">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="title text-[22px]">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-surface text-text-soft">
              <CloseIcon size={20} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
