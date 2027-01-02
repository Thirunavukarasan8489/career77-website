"use server";

import { headers } from "next/headers";
import type { ActionState } from "@/lib/action-state";
import { formObject, runAction } from "@/middleware/action-wrapper";
import { contactSchema } from "./support.schema";
import { saveContactMessage } from "./support.controller";

export async function sendContact(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formObject(fd);
  const token = fd.get("cf-turnstile-response");
  return runAction(async () => {
    await saveContactMessage(contactSchema.parse(values), await headers(), typeof token === "string" ? token : undefined);
    return { ok: true };
  }, values);
}
