import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { AppError } from "@/server/shared/errors";
import { safeEqual } from "@/server/shared/ids";

const base = () => (env.CASHFREE_ENV === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg");

export type GatewayOrder = { order_id: string; order_status: string; order_amount: number; order_currency: string; payment_session_id?: string };

export const paymentsConfigured = () => Boolean(env.CASHFREE_APP_ID && env.CASHFREE_SECRET);

async function call<T>(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
  if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET) throw new AppError(503, "PAYMENTS_OFF", "Payments aren't open yet. Please check back soon.");
  const res = await fetch(base() + path, {
    method: init.method,
    headers: {
      "content-type": "application/json",
      "x-api-version": env.CASHFREE_API_VERSION,
      "x-client-id": env.CASHFREE_APP_ID,
      "x-client-secret": env.CASHFREE_SECRET,
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`cashfree ${init.method} ${res.status}`);
  return (await res.json()) as T;
}

export function createOrder(o: { orderId: string; amountPaise: number; userId: string; phone: string; email?: string; name: string; returnUrl: string; notifyUrl: string }) {
  return call<GatewayOrder>("/orders", {
    method: "POST",
    body: {
      order_id: o.orderId,
      order_amount: o.amountPaise / 100,
      order_currency: "INR",
      customer_details: { customer_id: o.userId, customer_phone: o.phone, customer_email: o.email, customer_name: o.name },
      order_meta: { return_url: o.returnUrl, notify_url: o.notifyUrl },
    },
  });
}

export const fetchOrder = (orderId: string) => call<GatewayOrder>(`/orders/${encodeURIComponent(orderId)}`, { method: "GET" });

const MAX_AGE_MS = 5 * 60_000;

/** signature = Base64(HMAC-SHA256(timestamp + raw body, client secret)). The raw text matters: re-serialised JSON will not match. */
export function verifyWebhook(rawBody: string, timestamp: string | null, signature: string | null, now = Date.now()): boolean {
  if (!env.CASHFREE_SECRET || !timestamp || !signature || !/^\d{10,13}$/.test(timestamp)) return false;
  const sent = timestamp.length === 13 ? Number(timestamp) : Number(timestamp) * 1000;
  if (Math.abs(now - sent) > MAX_AGE_MS) return false;
  return safeEqual(signature, createHmac("sha256", env.CASHFREE_SECRET).update(timestamp + rawBody).digest("base64"));
}
