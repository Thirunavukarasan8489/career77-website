"use server";

import { revalidatePath } from "next/cache";
import { requireAction } from "@/server/auth/session";
import { runAction } from "@/server/shared/action";
import { markAllRead } from "./service";

export async function markNotificationsRead(): Promise<void> {
  await runAction(async () => {
    const { userId } = await requireAction();
    await markAllRead(userId);
    revalidatePath("/notifications");
    return { ok: true };
  });
}
