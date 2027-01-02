import type { ReactNode } from "react";
import { cn } from "@/lib/class-names";
import { AlertIcon, CheckIcon } from "./icons";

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
