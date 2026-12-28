import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { hmac, safeEqual } from "@/server/shared/ids";
import { PLANS_TAG } from "@/server/subscription/plans";

/**
 * The admin side calls this after it changes plans or credit costs.
 * x-signature = base64url(HMAC-SHA256(REVALIDATE_SECRET, `${x-timestamp}.plans`)), valid for five minutes.
 */
export async function POST(req: NextRequest) {
  const ts = req.headers.get("x-timestamp") ?? "";
  const fresh = /^\d{13}$/.test(ts) && Math.abs(Date.now() - Number(ts)) < 5 * 60_000;
  if (!fresh || !safeEqual(req.headers.get("x-signature") ?? "", hmac(env.REVALIDATE_SECRET, `${ts}.${PLANS_TAG}`))) return new Response(null, { status: 401 });
  revalidateTag(PLANS_TAG, "max");
  return new Response(null, { status: 204 });
}
