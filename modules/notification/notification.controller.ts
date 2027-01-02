import "server-only";
import { Notification } from "./notification.model";

export async function notify(candidateId: string, text: string, href?: string): Promise<void> {
  await Notification.create({ candidateId, text, href });
}

export type NotificationView = { id: string; text: string; href?: string; read: boolean; at: string };

export async function listNotifications(candidateId: string, limit = 50): Promise<NotificationView[]> {
  const rows = await Notification.find({ candidateId }).sort({ createdAt: -1 }).limit(limit).lean();
  return rows.map((n) => ({ id: String(n._id), text: n.text, href: n.href, read: Boolean(n.readAt), at: n.createdAt.toISOString() }));
}

export async function countUnreadNotifications(candidateId: string): Promise<number> {
  return Notification.countDocuments({ candidateId, readAt: null });
}

export async function markAllNotificationsRead(candidateId: string): Promise<void> {
  await Notification.updateMany({ candidateId, readAt: null }, { $set: { readAt: new Date() } });
}
