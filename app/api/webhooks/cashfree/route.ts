import type { NextRequest } from "next/server";
import { connectDatabase } from "@/config/database";
import { verifyWebhook } from "@/modules/payment/cashfree";
import { handleWebhook, type CashfreeEvent } from "@/modules/payment/payment.controller";
import { readBody } from "@/middleware/read-body";
import { sha256 } from "@/utils/ids";
import { logger } from "@/config/logger";

const reply = (status: number) => new Response(null, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  const raw = await readBody(req); // the signature covers the exact text, so it is checked before parsing
  if (raw === null) return reply(413);
  if (!verifyWebhook(raw, req.headers.get("x-webhook-timestamp"), req.headers.get("x-webhook-signature"))) return reply(401);
  let event: CashfreeEvent;
  try {
    event = JSON.parse(raw) as CashfreeEvent;
  } catch {
    return reply(400);
  }
  try {
    await connectDatabase();
    await handleWebhook(req.headers.get("x-idempotency-key") ?? sha256(raw), event);
    return reply(200);
  } catch (err) {
    logger.error({ err }, "cashfree webhook failed");
    return reply(500); // Cashfree sends it again
  }
}
