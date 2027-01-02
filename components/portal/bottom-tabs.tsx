"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChartIcon, DocIcon, HomeIcon, MicIcon, MoreIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/class-names";
import { candidatePath } from "@/lib/site";

const TABS = [
  { href: candidatePath("/dashboard"), label: "Home", Icon: HomeIcon },
  { href: candidatePath("/resume"), label: "Resume", Icon: DocIcon },
  { href: candidatePath("/interviews"), label: "Interviews", Icon: MicIcon },
  { href: candidatePath("/reports"), label: "Reports", Icon: ChartIcon },
];
const MORE = [
  { href: candidatePath("/roadmap"), label: "Roadmap" },
  { href: candidatePath("/training"), label: "Training" },
  { href: candidatePath("/billing"), label: "Billing" },
  { href: candidatePath("/settings"), label: "Settings" },
];
const item = "flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[12px] font-semibold leading-4";

export function BottomTabs() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const inMore = MORE.some((m) => path.startsWith(m.href));
  return (
    <>
      <nav aria-label="Portal" className="fixed inset-x-0 bottom-0 z-30 border-t border-outline bg-card pb-[env(safe-area-inset-bottom)] xl:hidden">
        <ul className="mx-auto grid max-w-[640px] grid-cols-5">
          {TABS.map(({ href, label, Icon }) => {
            const active = path.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className={cn(item, active ? "text-primary" : "text-text-var")}>
                  <Icon size={22} />
                  {label}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={cn(item, inMore ? "text-primary" : "text-text-var")}>
              <MoreIcon size={22} />
              More
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="More">
        <ul>
          {MORE.map((m) => (
            <li key={m.href} className="border-t border-outline first:border-0">
              <Link href={m.href} onClick={() => setOpen(false)} aria-current={path.startsWith(m.href) ? "page" : undefined} className="flex min-h-14 items-center text-[17px] font-semibold aria-[current=page]:text-primary">
                {m.label}
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
