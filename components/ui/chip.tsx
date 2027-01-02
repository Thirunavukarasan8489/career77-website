import type { ReactNode } from "react";
import { cn } from "@/lib/class-names";

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-chip px-3.5 py-2 text-[14px] leading-5", className)}>{children}</span>;
}
