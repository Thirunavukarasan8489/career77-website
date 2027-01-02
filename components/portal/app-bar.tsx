import Link from "next/link";
import { BellIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { formatNumber, getInitials } from "@/lib/format";
import { TopTabs } from "./top-tabs";
import { candidatePath } from "@/lib/site";

export function AppBar({ name, credits, unread }: { name: string; credits: number; unread: number }) {
  return (
    <header className="relative mx-auto flex max-w-[1408px] items-center justify-between gap-2 px-4 pt-2 xl:px-6 xl:pt-4">
      <Logo href={candidatePath("/dashboard")} />
      <TopTabs />
      <div className="flex items-center gap-2">
        <Link href={candidatePath("/billing")} className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-chip bg-card px-4 text-[14px] font-bold leading-5 shadow-card hover:text-primary">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
          <span>{formatNumber(credits)}<span className="max-[380px]:sr-only"> credits</span></span>
        </Link>
        <Link href={candidatePath("/notifications")} className="relative grid size-11 place-items-center rounded-full bg-card shadow-card hover:text-primary" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <BellIcon size={20} />
          {unread > 0 && <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-card bg-accent" />}
        </Link>
        <Link href={candidatePath("/settings")} aria-label="Your account" className="grid size-11 place-items-center rounded-full bg-ink text-[15px] font-extrabold text-on-ink hover:bg-ink-raised">
          <span aria-hidden="true">{getInitials(name)}</span>
        </Link>
      </div>
    </header>
  );
}
