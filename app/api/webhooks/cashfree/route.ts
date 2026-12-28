import type { NextRequest } from "next/server";
import { connectMongo } from "@/db/mongo";
import { verifyWebhook } from "@/server/payment/cashfree";
import { handleWebhook, type CashfreeEvent } from "@/server/payment/service";
import { sha256 } from "@/server/shared/ids";
import { logger } from "@/server/shared/logger";

const reply = (status: number) => new Response(null, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > 100 * 1024) return reply(413);
  const raw = await req.text(); // the signature covers the exact bytes, so it is checked before parsing
  if (raw.length > 100 * 1024) return reply(413);
  if (!verifyWebhook(raw, req.headers.get("x-webhook-timestamp"), req.headers.get("x-webhook-signature"))) return reply(401);
  let event: CashfreeEvent;
  try {
    event = JSON.parse(raw) as CashfreeEvent;
  } catch {
    return reply(400);
  }
  try {
    await connectMongo();
    await handleWebhook(req.headers.get("x-idempotency-key") ?? sha256(raw), event);
    return reply(200);
  } catch (err) {
    logger.error({ err }, "cashfree webhook failed");
    return reply(500); // Cashfree sends it again
  }
}
