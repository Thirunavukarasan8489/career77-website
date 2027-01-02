import { cn } from "@/lib/class-names";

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

function getSkillLevel(value: number | null): { label: string; bar: string } {
  if (value === null) return { label: "Not tested", bar: "bg-bar-low" };
  if (value >= 80) return { label: "Strong", bar: "bg-bar-strong" };
  if (value >= 65) return { label: "Good", bar: "bg-bar-good" };
  if (value >= 50) return { label: "Building", bar: "bg-bar-good" };
  return { label: "Focus", bar: "bg-bar-low" };
}

export function SkillBar({ name, value, showLevel = true }: { name: string; value: number | null; showLevel?: boolean }) {
  const level = getSkillLevel(value);
  return (
    <div className={cn("grid items-center gap-x-3.5", showLevel ? "grid-cols-[110px_1fr_68px]" : "grid-cols-[130px_1fr]")}>
      <span className="text-[15px] leading-6 text-text-soft">{name}</span>
      <ProgressBar value={value ?? 0} label={`${name}: ${level.label}`} barClass={level.bar} className="h-2.5" />
      {showLevel && <span className="text-right text-[13px] text-text-var">{level.label}</span>}
    </div>
  );
}
