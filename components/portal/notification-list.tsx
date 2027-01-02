import Link from "next/link";
import { cn } from "@/lib/class-names";
import { formatTimeAgo } from "@/lib/format";
import type { NotificationView } from "@/modules/notification/notification.controller";

export function NotificationList({ items }: { items: NotificationView[] }) {
  return (
    <ul>
      {items.map((n) => {
        const text = <span className="block text-[15px] leading-6 text-text">{n.text}</span>;
        return (
          <li key={n.id} className="flex gap-3 border-t border-outline py-3 pb-[18px]">
            <span aria-hidden="true" className={cn("mt-2 size-2 shrink-0 rounded-full", n.read ? "bg-text-var" : "bg-panel dark:bg-primary")} />
            <div>
              {n.href ? <Link href={n.href} className="inline-flex min-h-6 hover:underline">{text}</Link> : text}
              <span className="block text-[13px] leading-5 text-text-var">{!n.read && <span className="sr-only">Unread. </span>}{formatTimeAgo(n.at)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
