import type { ReactNode } from "react";
import { cn } from "@/lib/class-names";

/** Inner-page headline: 48px on phones, about 104px at 1440px. */
export const pageTitle = "display text-[clamp(48px,7.2vw,112px)] leading-[0.92]";
export const lead = "text-[clamp(18px,1.4vw,20px)] leading-[1.45] text-text-var";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("eyebrow", className)}>{children}</p>;
}
