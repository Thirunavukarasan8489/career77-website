import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { AppError } from "@/utils/errors";
import { newRequestId } from "@/utils/ids";
import { logger } from "@/config/logger";

export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$ACTION") && k !== "cf-turnstile-response") out[k] = v;
  return out;
}

/** Turns thrown errors into a form state. Next.js already checks that the Origin matches for Server Actions. */
export async function runAction(fn: () => Promise<ActionState>, values?: Record<string, string>): Promise<ActionState> {
  try {
    return await fn();
  } catch (err) {
    unstable_rethrow(err); // redirects and not-found are control flow, not failures
    if (err instanceof z.ZodError) return { ok: false, fields: z.flattenError(err).fieldErrors as Record<string, string[]>, values };
    if (err instanceof AppError) return { ok: false, message: err.publicMessage, values };
    logger.error({ err, requestId: newRequestId() }, "unhandled action error");
    return { ok: false, message: "Something went wrong. Please try again.", values };
  }
}
