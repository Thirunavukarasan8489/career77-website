import type { ReactNode } from "react";
import { Logo } from "./logo";

export function MessagePage({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-[760px] flex-col items-center justify-center px-5 py-16 text-center">
      <Logo />
      <h1 className="display mt-10 text-balance text-[clamp(44px,7.2vw,96px)] leading-[0.92]">{title}</h1>
      <p className="mt-6 max-w-[46ch] text-[18px] leading-7 text-text-var">{children}</p>
      {action && <div className="mt-8 flex flex-wrap justify-center gap-2">{action}</div>}
    </main>
  );
}
