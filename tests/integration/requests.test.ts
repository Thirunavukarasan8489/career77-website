import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { POST as cashfreeWebhook } from "@/app/api/webhooks/cashfree/route";
import { CreditCost } from "@/modules/credit/credit-cost.model";
import { Notification } from "@/modules/notification/notification.model";
import { SubscriptionPlan } from "@/modules/subscription/subscription-plan.model";
import { ACCESS_COOKIE, CSRF_COOKIE } from "@/lib/cookies";
import { createSession } from "@/modules/auth/session";
import { markNotificationsRead } from "@/modules/notification/notification.actions";
import { newCsrfToken } from "@/middleware/csrf";
import { apiRoute } from "@/middleware/api-route";
import { listPlans, listPublicPlans } from "@/modules/subscription/subscription-plan.controller";
import { makeCandidate, withDatabase } from "./helpers";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined), delete: (name: string) => jar.delete(name) }),
  headers: async () => new Headers(),
}));

withDatabase();
beforeEach(() => jar.clear());

const params = { params: Promise.resolve({}) };

/** A body of `chunks` × 16 KB without a length header. It counts how much was really taken. */
function endless(chunks: number) {
  const seen = { kb: 0 };
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (seen.kb >= chunks * 16) return c.close();
      seen.kb += 16;
      c.enqueue(new Uint8Array(16 * 1024).fill(97));
    },
  });
  return { seen, body };
}

function post(path: string, over: { body?: BodyInit; token?: string; ip?: string } = {}) {
  const csrf = newCsrfToken();
  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    body: over.body,
    headers: { origin: "http://localhost:3000", "x-csrf-token": csrf, cookie: `${CSRF_COOKIE}=${csrf}${over.token ? `; ${ACCESS_COOKIE}=${over.token}` : ""}`, "x-forwarded-for": over.ip ?? "10.0.0.1" },
    duplex: "half",
  } as never);
}
async function signIn() {
  const u = await makeCandidate();
  const { access } = await createSession(u.candidate, "test");
  return { ...u, access };
}

describe("size of a request", () => {
  it("stops reading a webhook at the limit, also without a length header", async () => {
    const { seen, body } = endless(200);
    expect((await cashfreeWebhook(post("/api/webhooks/cashfree", { body }))).status).toBe(413);
    expect(seen.kb).toBeLessThanOrEqual(160);
  });
  it("stops reading every other request at the limit", async () => {
    const { seen, body } = endless(200);
    const handler = apiRoute({ auth: "none", body: z.strictObject({ a: z.string() }) }, async () => "ok");
    expect((await handler(post("/api/v1/x", { body }), params)).status).toBe(413);
    expect(seen.kb).toBeLessThanOrEqual(160);
  });
  it("still reads a normal body with letters of several bytes", async () => {
    const handler = apiRoute({ auth: "none", body: z.strictObject({ name: z.string() }) }, async ({ body }) => body.name);
    const res = await handler(post("/api/v1/x", { body: JSON.stringify({ name: "பிரியா ₹" }) }), params);
    expect(await res.json()).toEqual({ data: "பிரியா ₹" });
  });
});

describe("limit for changes", () => {
  it("applies to a route without its own limit, for each person", async () => {
    const [a, b] = [await signIn(), await signIn()];
    const handler = apiRoute({ auth: "required" }, async () => "ok");
    const codes: number[] = [];
    for (let i = 0; i < 61; i++) codes.push((await handler(post("/api/v1/x", { token: a.access }), params)).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(60);
    expect(codes.at(-1)).toBe(429);
    expect((await handler(post("/api/v1/x", { token: b.access }), params)).status).toBe(200);
  });
  it("applies to routes without sign-in, for each address", async () => {
    const handler = apiRoute({ auth: "none" }, async () => "ok");
    let last = 200;
    for (let i = 0; i < 301; i++) last = (await handler(post("/api/v1/x", { ip: "10.9.9.9" }), params)).status;
    expect(last).toBe(429);
    expect((await handler(post("/api/v1/x", { ip: "10.9.9.8" }), params)).status).toBe(200);
  });
  it("applies to actions, and blocked ones change nothing", async () => {
    const { id, access } = await signIn();
    jar.set(ACCESS_COOKIE, access);
    for (let i = 0; i < 60; i++) await markNotificationsRead();
    await Notification.create({ candidateId: id, text: "New", href: "/candidate/reports" });
    await markNotificationsRead();
    expect(await Notification.countDocuments({ candidateId: id, readAt: null })).toBe(1);
  });
});

describe("health", () => {
  it("asks the database once for many calls", async () => {
    const mongoose = (await import("mongoose")).default;
    const { GET } = await import("@/app/api/health/route");
    const { connectDatabase } = await import("@/config/database");
    await connectDatabase();
    const ping = vi.fn(async () => ({ ok: 1 }));
    const admin = vi.spyOn(mongoose.connection.db!, "admin").mockReturnValue({ ping } as never);
    const answers = await Promise.all(Array.from({ length: 20 }, () => GET()));
    expect(answers.map((r) => r.status)).toEqual(answers.map(() => 200));
    expect((await GET()).status).toBe(200);
    expect(ping).toHaveBeenCalledTimes(1);
    admin.mockRestore();
  });
});

describe("database address", () => {
  it("is used again after it changes while the app runs, as with `next dev`", async () => {
    const mongoose = (await import("mongoose")).default;
    const before = process.env.MONGODB_URI ?? "";
    const use = async (uri: string) => {
      process.env.MONGODB_URI = uri;
      vi.resetModules();
      const { connectDatabase } = await import("@/config/database");
      await Promise.all([connectDatabase(), connectDatabase()]);
      return mongoose.connection.name;
    };
    const first = new URL(before).pathname.slice(1);
    expect(await use(before)).toBe(first);
    expect(await use(before.replace(first, `${first}_new`))).toBe(`${first}_new`);
    expect(await use(before)).toBe(first);
  });

  it("of the admin panel doesn't stop the website, but is never opened", async () => {
    const before = process.env.MONGODB_URI ?? "";
    try {
      for (const uri of ["mongodb://127.0.0.1:27017/career77_dev", "mongodb://user:word@host-1:27017,host-2:27017/career77_prod?replicaSet=rs0"]) {
        process.env.MONGODB_URI = uri;
        vi.resetModules();
        const [{ env }, { connectDatabase }] = await Promise.all([import("@/config/env"), import("@/config/database")]);
        expect(env.SITE_URL).toBeTruthy();
        const error = await connectDatabase().then(() => null, (err: Error) => err);
        expect(error?.message).toContain("database of the admin panel");
        expect(error?.message).not.toContain("word@");
      }
    } finally {
      process.env.MONGODB_URI = before;
      vi.resetModules();
    }
  });
});

describe("prices on the public page", () => {
  const plan = (key: string, over: object = {}) => ({ key, name: key, status: "active", creditsOnSignUp: 0, creditsPerMonth: 10, features: [], sortOrder: 0, ...over });

  it("are left out while nothing is on sale", async () => {
    await CreditCost.create({ actionKey: "resume_analysis", credits: 20, status: "draft" });
    await SubscriptionPlan.create(plan("draft", { status: "draft", monthlyPriceInPaise: 49900 }) as never);
    const { plans, costs } = await listPublicPlans();
    expect(costs).toEqual([]);
    expect(plans.map((p) => [p.name, p.monthlyPriceInPaise, p.creditsPerMonth])).toEqual([["Free", null, null], ["Plus", null, null], ["Pro", null, null]]);
    expect(await listPlans()).toEqual([]);
  });
  it("show any number of plans in the order of the admin panel", async () => {
    await SubscriptionPlan.create([plan("e", { sortOrder: 5 }), plan("free", { sortOrder: 1 }), plan("c", { sortOrder: 3, yearlyPriceInPaise: 99900 }), plan("b", { sortOrder: 2, monthlyPriceInPaise: 9900 }), plan("d", { sortOrder: 4 })] as never);
    await CreditCost.updateOne({ actionKey: "resume_analysis" }, { $set: { status: "active" } });
    const { plans, costs } = await listPublicPlans();
    expect(plans.map((p) => p.key)).toEqual(["free", "b", "c", "d", "e"]);
    expect(plans[2]).toEqual({ key: "c", name: "c", monthlyPriceInPaise: null, yearlyPriceInPaise: 99900, creditsOnSignUp: 0, creditsPerMonth: 10, features: [] });
    expect(costs).toEqual([{ tool: "Resume review", credits: "20" }]);
  });
  it("survive a row with missing fields", async () => {
    await SubscriptionPlan.deleteMany({});
    await SubscriptionPlan.collection.insertOne({ key: "basic", name: "Basic", status: "active" } as never);
    expect((await listPublicPlans()).plans).toEqual([{ key: "basic", name: "Basic", monthlyPriceInPaise: null, yearlyPriceInPaise: null, creditsOnSignUp: 0, creditsPerMonth: 0, features: [] }]);
  });
});
