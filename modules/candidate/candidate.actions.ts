"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/cookies";
import { requireAction, revokeAllSessions } from "@/modules/auth/session";
import { formObject, runAction } from "@/middleware/action-wrapper";
import { recordConsent } from "./consent";
import { consentSchema, deleteSchema, onboardingSchema, profileSchema } from "./candidate.schema";
import { deleteAccount, finishOnboarding, updateProfile } from "./candidate.controller";
import { candidatePath } from "@/lib/site";

export async function onboardingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  return runAction(async () => {
    const { userId } = await requireAction();
    await finishOnboarding(userId, onboardingSchema.parse(values));
    redirect(candidatePath("/resume"));
  }, values);
}

export async function profileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  return runAction(async () => {
    const { userId } = await requireAction();
    await updateProfile(userId, profileSchema.parse(values));
    revalidatePath(candidatePath("/settings"));
    return { ok: true, message: "Saved." };
  }, values);
}

export async function consentAction(kind: "ai_processing" | "voice_recording", granted: boolean): Promise<ActionState> {
  return runAction(async () => {
    const { userId } = await requireAction();
    const v = consentSchema.parse({ kind, granted });
    await recordConsent(userId, v.kind, v.granted, "settings");
    revalidatePath(candidatePath("/settings"));
    return { ok: true, message: "Saved." };
  });
}

async function dropCookies() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function signOutEverywhereAction(): Promise<void> {
  const { userId } = await requireAction();
  await revokeAllSessions(userId);
  await dropCookies();
  redirect("/login?tab=login");
}

export async function deleteAccountAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { userId } = await requireAction();
    deleteSchema.parse(formObject(fd));
    await deleteAccount(userId);
    await dropCookies();
    redirect("/");
  });
}
