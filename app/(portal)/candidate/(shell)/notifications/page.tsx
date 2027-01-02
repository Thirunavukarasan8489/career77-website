import type { Metadata } from "next";
import { NotificationList } from "@/components/portal/notification-list";
import { PageHead } from "@/components/portal/page-head";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requirePage } from "@/modules/auth/session";
import { markNotificationsRead } from "@/modules/notification/notification.actions";
import { listNotifications } from "@/modules/notification/notification.controller";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { candidateId } = await requirePage();
  const items = await listNotifications(candidateId);
  const unread = items.some((n) => !n.read);
  return (
    <>
      <PageHead title="Notifications" action={unread && <form action={markNotificationsRead}><Button type="submit" variant="outline">Mark all as read</Button></form>} />
      {items.length ? <Card className="rounded-hero px-7 pb-3 pt-5 [&_li:first-child]:border-0"><NotificationList items={items} /></Card> : <EmptyState title="Nothing here yet">We’ll tell you when a report or resume review is ready.</EmptyState>}
    </>
  );
}
