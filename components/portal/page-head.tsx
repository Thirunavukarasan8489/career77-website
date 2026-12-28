import type { ReactNode } from "react";

export function PageHead({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-3 xl:pt-0">
      <div>
        <h1 className="display text-[clamp(36px,4.2vw,60px)] leading-none">{title}</h1>
        {children && <p className="mt-3 max-w-[62ch] text-[16px] leading-6 text-text-var">{children}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** Shown wherever built-in sample rules, not the AI, produced the text. Never happens in production. */
export function SampleNote({ source }: { source: string }) {
  if (source !== "sample") return null;
  return (
    <p role="note" className="mb-4 rounded-card border-[1.5px] border-dashed border-accent px-5 py-3 text-[14px] leading-5 text-text-soft">
      <strong>Sample feedback.</strong> No AI key is set on this machine, so simple built-in rules wrote this.
    </p>
  );
}
