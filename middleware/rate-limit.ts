import "server-only";
import { kv } from "@/config/redis";
import { env } from "@/config/env";
import { AppError } from "@/utils/errors";
import { sha256 } from "@/utils/ids";

export type LimitRule = { key: string; max: number; windowSec: number; by: "ip" | "user" };

/**
 * Proxies append the address they saw, so the trustworthy entry is counted from the right.
 * Anything further left was supplied by the client.
 */
export function clientIp(headers: Headers): string {
  const hops = env.TRUSTED_PROXY_HOPS;
  const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (hops === 0 || chain.length === 0) return "direct";
  return chain[Math.max(0, chain.length - hops)] ?? "direct";
}

export async function limitBy(key: string, id: string, max: number, windowSec: number): Promise<void> {
  // The id may be an email or an IP address, so only its hash is stored.
  const { count, ttl } = await kv().hit(`rl:${key}:${sha256(id).slice(0, 32)}`, windowSec);
  if (count > max) {
    const mins = Math.ceil(ttl / 60);
    throw new AppError(429, "RATE_LIMITED", `Too many tries. Please wait ${mins <= 1 ? "a minute" : `${mins} minutes`} and try again.`, ttl);
  }
}

/**
 * For every change that has no limit of its own. Without sign-in it counts by address, and a college or a
 * mobile network shares one address, so that number is higher.
 */
export function limitWrites(headers: Headers, userId: string | null): Promise<void> {
  return userId ? limitBy("write", `u:${userId}`, 60, 60) : limitBy("write", `ip:${clientIp(headers)}`, 300, 60);
}

export function rateLimit(rule: LimitRule, headers: Headers, userId: string | null): Promise<void> {
  const id = rule.by === "user" && userId ? `u:${userId}` : `ip:${clientIp(headers)}`;
  return limitBy(rule.key, id, rule.max, rule.windowSec);
}
