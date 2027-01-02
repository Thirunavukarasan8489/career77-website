import type { HTMLAttributes } from "react";
import { cn } from "@/lib/class-names";

export type Tone = "card" | "panel" | "ink" | "outline";

export const toneClass: Record<Tone, string> = {
  card: "bg-card text-text shadow-card",
  panel: "bg-panel text-on-panel",
  ink: "bg-ink text-on-ink",
  outline: "border-[1.5px] border-outline text-text",
};

export function Card({
  tone = "card",
  as: Tag = "div",
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { tone?: Tone; as?: "div" | "section" | "article" | "li" | "aside" }) {
  return <Tag className={cn("rounded-panel", toneClass[tone], className)} {...rest} />;
}
