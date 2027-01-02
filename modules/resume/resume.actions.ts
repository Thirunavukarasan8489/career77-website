"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { requireAction } from "@/modules/auth/session";
import { formObject, runAction } from "@/middleware/action-wrapper";
import { limitRequests } from "@/middleware/rate-limit";
import { answerSchema, tailorSchema } from "./resume.schema";
import { answerMissing, createTailored } from "./resume.controller";
import { candidatePath } from "@/lib/site";

export async function answerMissingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  return runAction(async () => {
    const { candidateId } = await requireAction();
    const v = answerSchema.parse(values);
    await answerMissing(candidateId, v.versionId, v.missingId, v.answer);
    revalidatePath(candidatePath("/resume"), "layout");
    return { ok: true, message: "Added to your resume." };
  }, values);
}

export async function tailorAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  return runAction(async () => {
    const { candidateId } = await requireAction();
    const v = tailorSchema.parse(values);
    await limitRequests("ai", candidateId, 6, 60);
    const id = await createTailored(candidateId, v.role, v.key);
    redirect(candidatePath(`/resume/${id}`));
  }, values);
}
