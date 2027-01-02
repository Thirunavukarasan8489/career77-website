import "server-only";
import { env } from "@/config/env";
import { AppError } from "@/utils/errors";
import { sha256 } from "@/utils/ids";
import { addToCount } from "@/utils/temporary-values";

export type LimitRule = { key: string; max: number; windowSec: number; by: "ip" | "candidate" };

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

/** One home or phone gets a whole /64 block of IPv6 addresses, so the block counts as one address. */
export function limitAddress(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** The visitor's address for counting. Use clientIp() where the real one is needed. */
export const visitorAddress = (headers: Headers) => limitAddress(clientIp(headers));

const waitText = (sec: number) => {
  const minutes = Math.ceil(sec / 60);
  if (minutes <= 1) return "a minute";
  return minutes < 90 ? `${minutes} minutes` : `${Math.ceil(minutes / 60)} hours`;
};

export async function limitRequests(key: string, id: string, max: number, windowSec: number): Promise<void> {
  // The id may be an email or an IP address, so only its hash is stored.
  const { count, secondsLeft } = await addToCount(`rl:${key}:${sha256(id).slice(0, 32)}`, windowSec);
  if (count > max) {
    throw new AppError(429, "RATE_LIMITED", `Too many tries. Please wait ${waitText(secondsLeft)} and try again.`, secondsLeft);
  }
}

/**
 * For every change that has no limit of its own. Without sign-in it counts by address, and a college or a
 * mobile network shares one address, so that number is higher.
 */
export function limitChanges(headers: Headers, candidateId: string | null): Promise<void> {
  return candidateId ? limitRequests("write", `u:${candidateId}`, 60, 60) : limitRequests("write", `ip:${visitorAddress(headers)}`, 300, 60);
}

export function limitRoute(rule: LimitRule, headers: Headers, candidateId: string | null): Promise<void> {
  const id = rule.by === "candidate" && candidateId ? `u:${candidateId}` : `ip:${visitorAddress(headers)}`;
  return limitRequests(rule.key, id, rule.max, rule.windowSec);
}
