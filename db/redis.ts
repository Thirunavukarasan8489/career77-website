import "server-only";
import Redis from "ioredis";
import { env, isProduction } from "@/lib/env";

/** The few operations the app needs. Backed by Redis, or by memory for local development without Redis. */
export interface Kv {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  /** Sets only if absent. Returns true when this call created the key. */
  setNx(key: string, value: string, ttlSec: number): Promise<boolean>;
  /** Adds one and starts the expiry on the first hit. Returns the count and the seconds left. */
  hit(key: string, ttlSec: number): Promise<{ count: number; ttl: number }>;
  ttl(key: string): Promise<number>;
  /** Reads and deletes in one step. */
  take(key: string): Promise<string | null>;
  del(...keys: string[]): Promise<void>;
  ping(): Promise<boolean>;
}

const HIT = `local c = redis.call('INCR', KEYS[1])
if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return {c, redis.call('TTL', KEYS[1])}`;

class RedisKv implements Kv {
  constructor(private r: Redis) {}
  get = (k: string) => this.r.get(k);
  async set(k: string, v: string, ttl: number) {
    await this.r.set(k, v, "EX", ttl);
  }
  async setNx(k: string, v: string, ttl: number) {
    return (await this.r.set(k, v, "EX", ttl, "NX")) === "OK";
  }
  async hit(k: string, ttl: number) {
    const [count, left] = (await this.r.eval(HIT, 1, k, ttl)) as [number, number];
    return { count, ttl: Math.max(left, 1) };
  }
  ttl = (k: string) => this.r.ttl(k);
  take = (k: string) => this.r.getdel(k);
  async del(...keys: string[]) {
    if (keys.length) await this.r.del(...keys);
  }
  async ping() {
    return (await this.r.ping()) === "PONG";
  }
}

export class MemoryKv implements Kv {
  private m = new Map<string, { v: string; exp: number }>();
  private live(k: string) {
    const e = this.m.get(k);
    if (e && e.exp <= Date.now()) {
      this.m.delete(k);
      return undefined;
    }
    return e;
  }
  async get(k: string) {
    return this.live(k)?.v ?? null;
  }
  async set(k: string, v: string, ttl: number) {
    this.m.set(k, { v, exp: Date.now() + ttl * 1000 });
  }
  async setNx(k: string, v: string, ttl: number) {
    if (this.live(k)) return false;
    await this.set(k, v, ttl);
    return true;
  }
  async hit(k: string, ttl: number) {
    const e = this.live(k);
    const count = Number(e?.v ?? 0) + 1;
    const exp = e?.exp ?? Date.now() + ttl * 1000;
    this.m.set(k, { v: String(count), exp });
    return { count, ttl: Math.max(1, Math.ceil((exp - Date.now()) / 1000)) };
  }
  async ttl(k: string) {
    const e = this.live(k);
    return e ? Math.ceil((e.exp - Date.now()) / 1000) : -2;
  }
  async take(k: string) {
    const v = await this.get(k);
    this.m.delete(k);
    return v;
  }
  async del(...keys: string[]) {
    keys.forEach((k) => this.m.delete(k));
  }
  async ping() {
    return true;
  }
}

const g = globalThis as unknown as { __kv?: Kv };

export function kv(): Kv {
  if (g.__kv) return g.__kv;
  if (env.REDIS_URL) return (g.__kv = new RedisKv(new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3 })));
  if (isProduction) throw new Error("REDIS_URL is required in production.");
  return (g.__kv = new MemoryKv());
}
