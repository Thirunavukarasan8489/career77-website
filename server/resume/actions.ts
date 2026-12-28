"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { requireAction } from "@/server/auth/session";
import { formObject, runAction } from "@/server/shared/action";
import { limitBy } from "@/server/shared/rate-limit";
import { answerSchema, tailorSchema } from "./schemas";
import { answerMissing, createTailored } from "./service";

export async function answerMissingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  return runAction(async () => {
    const { userId } = await requireAction();
    const v = answerSchema.parse(values);
    await answerMissing(userId, v.versionId, v.missingId, v.answer);
    revalidatePath("/resume", "layout");
    return { ok: true, message: "Added to your resume." };
  }, values);
}

export async function tailorAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  return runAction(async () => {
    const { userId } = await requireAction();
    const v = tailorSchema.parse(values);
    await limitBy("ai", userId, 6, 60);
    const id = await createTailored(userId, v.role, v.key);
    redirect(`/resume/${id}`);
  }, values);
}
