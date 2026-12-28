import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AlertIcon, CheckIcon } from "./icons";

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-chip px-3.5 py-2 text-[14px] leading-5", className)}>{children}</span>;
}

export function ProgressBar({
  value,
  label,
  className,
  barClass = "bg-panel dark:bg-primary",
  trackClass = "bg-muted",
}: {
  value: number;
  label: string;
  className?: string;
  barClass?: string;
  trackClass?: string;
}) {
  const v = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-chip", trackClass, className)}
    >
      <div className={cn("h-full rounded-chip", barClass)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function skillLevel(value: number | null): { label: string; bar: string } {
  if (value === null) return { label: "Not tested", bar: "bg-bar-low" };
  if (value >= 80) return { label: "Strong", bar: "bg-bar-strong" };
  if (value >= 65) return { label: "Good", bar: "bg-bar-good" };
  if (value >= 50) return { label: "Building", bar: "bg-bar-good" };
  return { label: "Focus", bar: "bg-bar-low" };
}

export function SkillBar({ name, value, showLevel = true }: { name: string; value: number | null; showLevel?: boolean }) {
  const level = skillLevel(value);
  return (
    <div className={cn("grid items-center gap-x-3.5", showLevel ? "grid-cols-[110px_1fr_68px]" : "grid-cols-[130px_1fr]")}>
      <span className="text-[15px] leading-6 text-text-soft">{name}</span>
      <ProgressBar value={value ?? 0} label={`${name}: ${level.label}`} barClass={level.bar} className="h-2.5" />
      {showLevel && <span className="text-right text-[13px] text-text-var">{level.label}</span>}
    </div>
  );
}

/** Errors and successes always carry an icon as well as text. */
export function Notice({ kind, children, id, className }: { kind: "error" | "success" | "info"; children: ReactNode; id?: string; className?: string }) {
  return (
    <p
      id={id}
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 text-[15px] leading-6",
        kind === "error" && "text-error",
        kind === "success" && "text-success",
        kind === "info" && "text-text-soft",
        className,
      )}
    >
      {kind === "success" ? <CheckIcon size={18} className="mt-[3px] shrink-0" /> : <AlertIcon size={18} className="mt-[3px] shrink-0" />}
      <span>{children}</span>
    </p>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-panel border-[1.5px] border-dashed border-outline px-6 py-12 text-center">
      <h2 className="title text-[24px]">{title}</h2>
      <div className="mx-auto mt-2 max-w-[46ch] text-text-var">{children}</div>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-panel bg-muted", className)} />;
}
