import type { Metadata } from "next";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-5 pb-16 pt-[21px]">
      <Logo />
      <main id="main" className="flex w-full flex-col items-center">{children}</main>
    </div>
  );
}
