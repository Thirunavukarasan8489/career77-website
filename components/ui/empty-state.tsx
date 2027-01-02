import type { ReactNode } from "react";

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-panel border-[1.5px] border-dashed border-outline px-6 py-12 text-center">
      <h2 className="title text-[24px]">{title}</h2>
      <div className="mx-auto mt-2 max-w-[46ch] text-text-var">{children}</div>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}
