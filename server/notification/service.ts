import "server-only";
import { Notification } from "@/db/models/notification";

export async function notify(userId: string, text: string, href?: string): Promise<void> {
  await Notification.create({ userId, text, href });
}

export type NotificationView = { id: string; text: string; href?: string; read: boolean; at: string };

export async function listNotifications(userId: string, limit = 50): Promise<NotificationView[]> {
  const rows = await Notification.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
  return rows.map((n) => ({ id: String(n._id), text: n.text, href: n.href, read: Boolean(n.readAt), at: n.createdAt.toISOString() }));
}

export async function unreadCount(userId: string): Promise<number> {
  return Notification.countDocuments({ userId, readAt: null });
}

export async function markAllRead(userId: string): Promise<void> {
  await Notification.updateMany({ userId, readAt: null }, { $set: { readAt: new Date() } });
}
