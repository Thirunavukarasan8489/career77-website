"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard", label: "Home" },
  { href: "/resume", label: "Resume" },
  { href: "/interviews", label: "Interviews" },
  { href: "/reports", label: "Reports" },
  { href: "/roadmap", label: "Roadmap", also: "/training" },
  { href: "/settings", label: "Settings" },
];

export function TopTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Portal" className="absolute left-1/2 hidden -translate-x-1/2 xl:block">
      <ul className="flex gap-[3px] rounded-chip bg-card p-[5px] shadow-card">
        {TABS.map((t) => {
          const active = path.startsWith(t.href) || (t.also && path.startsWith(t.also));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex min-h-11 items-center rounded-chip px-[18px] text-[15px]", active ? "bg-panel font-bold text-on-panel" : "text-text-soft hover:text-primary")}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
