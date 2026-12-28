"use server";

import { headers } from "next/headers";
import type { ActionState } from "@/lib/action-state";
import { formObject, runAction } from "@/server/shared/action";
import { contactSchema } from "./schemas";
import { receiveContact } from "./service";

export async function sendContact(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  const token = fd.get("cf-turnstile-response");
  return runAction(async () => {
    await receiveContact(contactSchema.parse(values), await headers(), typeof token === "string" ? token : undefined);
    return { ok: true };
  }, values);
}
