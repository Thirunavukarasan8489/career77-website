"use server";

import { revalidatePath } from "next/cache";
import { requireAction } from "@/modules/auth/session";
import { runAction } from "@/middleware/action-wrapper";
import { markAllNotificationsRead } from "./notification.controller";
import { candidatePath } from "@/lib/site";

export async function markNotificationsRead(): Promise<void> {
  await runAction(async () => {
    const { candidateId } = await requireAction();
    await markAllNotificationsRead(candidateId);
    revalidatePath(candidatePath("/notifications"));
    return { ok: true };
  });
}
