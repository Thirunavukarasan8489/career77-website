"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireAction } from "@/server/auth/session";
import { runAction } from "@/server/shared/action";
import { setCancel } from "./service";

export async function setCancelAction(cancel: boolean): Promise<ActionState> {
  return runAction(async () => {
    const { userId } = await requireAction();
    await setCancel(userId, z.boolean().parse(cancel));
    revalidatePath("/billing");
    return { ok: true };
  });
}
