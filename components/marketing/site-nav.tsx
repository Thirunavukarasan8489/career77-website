"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { CloseIcon, MenuIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS } from "@/lib/site";
import { cn } from "@/lib/class-names";

export function SiteNav() {
  const pathname = usePathname();
  // Storing the path the menu was opened on closes it as soon as the route changes.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const box = boxRef.current;
    const button = buttonRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenOn(null);
        button?.focus();
        return;
      }
      if (e.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>("a[href], button")].filter((el) => el.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 760) setOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 px-4 pt-4">
      {open && <div aria-hidden="true" className="fixed inset-0 -z-10 bg-ink/40" onClick={() => setOpenOn(null)} />}
      <div ref={boxRef} className="relative mx-auto max-w-[1230px]">
        <nav aria-label="Main" className="flex h-16 items-center justify-between rounded-chip border border-outline bg-card pl-[22px] pr-2 shadow-card">
          <Logo />
          <ul className="hidden items-center md:flex xl:gap-0.5">
            {NAV_LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-chip px-2 text-[15px] lg:px-4",
                      active ? "bg-ink font-semibold text-on-ink" : "text-text-soft hover:text-primary",
                    )}
                  >
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="hidden items-center gap-1 md:flex">
            <Link href="/login?tab=login" className="inline-flex min-h-11 items-center rounded-chip px-3 text-[15px] font-semibold text-text-soft hover:text-primary lg:px-6">
              Log in
            </Link>
            <Link href="/login" className={buttonClass("primary", "md", "whitespace-nowrap")}>
              Start free <span aria-hidden="true">→</span>
            </Link>
          </div>
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpenOn(open ? null : pathname)}
            className="grid size-11 place-items-center rounded-full bg-muted text-text md:hidden"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </nav>
        <div id="site-menu" hidden={!open} className="absolute inset-x-0 top-[72px] max-h-[calc(100dvh-104px)] overflow-y-auto rounded-panel bg-card p-4 shadow-lift md:hidden">
          <ul>
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className="flex min-h-12 items-center rounded-input px-4 text-[17px] text-text-soft aria-[current=page]:bg-muted aria-[current=page]:font-bold aria-[current=page]:text-text"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2.5">
            <Link href="/login?tab=login" className={buttonClass("outline", "lg")}>Log in</Link>
            <Link href="/login" className={buttonClass("primary", "lg")}>Start free</Link>
          </div>
        </div>
      </div>
    </header>
  );
}
