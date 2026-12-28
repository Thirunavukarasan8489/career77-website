import type { ReactNode } from "react";

export function AuthTitle({ children, mark }: { children: ReactNode; mark: string }) {
  return (
    <h1 className="display mt-[26px] text-center text-[clamp(38px,5.4vw,78px)] leading-none">
      {children} <span className="inline-block border-b-[0.2em] border-accent-soft px-[0.08em] leading-[1.02] text-primary">{mark}</span>
    </h1>
  );
}

export const authCard = "mt-6 w-full max-w-[480px] rounded-hero bg-card px-[22px] py-6 shadow-card sm:mt-[18px] sm:p-9";
