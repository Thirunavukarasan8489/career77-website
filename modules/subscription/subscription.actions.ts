"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireAction } from "@/modules/auth/session";
import { runAction } from "@/middleware/action-wrapper";
import { setCancel } from "./subscription.controller";
import { candidatePath } from "@/lib/site";

export async function setCancelAction(cancel: boolean): Promise<ActionState> {
  return runAction(async () => {
    const { userId } = await requireAction();
    await setCancel(userId, z.boolean().parse(cancel));
    revalidatePath(candidatePath("/billing"));
    return { ok: true };
  });
}
