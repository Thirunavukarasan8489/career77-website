import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { POST as cashfreeWebhook } from "@/app/api/webhooks/cashfree/route";
import content from "@/content/plans.json";
import { CreditCost } from "@/modules/subscription/credit-cost.model";
import { Notification } from "@/modules/notification/notification.model";
import { Plan } from "@/modules/subscription/plan.model";
import { ACCESS_COOKIE, CSRF_COOKIE } from "@/lib/cookies";
import { createSession } from "@/modules/auth/session";
import { markNotificationsRead } from "@/modules/notification/notification.actions";
import { profileAction } from "@/modules/candidate/candidate.actions";
import { newCsrfToken } from "@/middleware/csrf";
import { route } from "@/middleware/request-wrapper";
import { getPlans, getPublicPlans } from "@/modules/subscription/plans";
import { makeUser, withDatabase } from "./helpers";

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
  const u = await makeUser();
  const { access } = await createSession(u.user, "test");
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
    const handler = route({ auth: "none", body: z.strictObject({ a: z.string() }) }, async () => "ok");
    expect((await handler(post("/api/v1/x", { body }), params)).status).toBe(413);
    expect(seen.kb).toBeLessThanOrEqual(160);
  });
  it("still reads a normal body with letters of several bytes", async () => {
    const handler = route({ auth: "none", body: z.strictObject({ name: z.string() }) }, async ({ body }) => body.name);
    const res = await handler(post("/api/v1/x", { body: JSON.stringify({ name: "பிரியா ₹" }) }), params);
    expect(await res.json()).toEqual({ data: "பிரியா ₹" });
  });
});

describe("limit for changes", () => {
  it("applies to a route without its own limit, for each person", async () => {
    const [a, b] = [await signIn(), await signIn()];
    const handler = route({ auth: "required" }, async () => "ok");
    const codes: number[] = [];
    for (let i = 0; i < 61; i++) codes.push((await handler(post("/api/v1/x", { token: a.access }), params)).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(60);
    expect(codes.at(-1)).toBe(429);
    expect((await handler(post("/api/v1/x", { token: b.access }), params)).status).toBe(200);
  });
  it("applies to routes without sign-in, for each address", async () => {
    const handler = route({ auth: "none" }, async () => "ok");
    let last = 200;
    for (let i = 0; i < 301; i++) last = (await handler(post("/api/v1/x", { ip: "10.9.9.9" }), params)).status;
    expect(last).toBe(429);
    expect((await handler(post("/api/v1/x", { ip: "10.9.9.8" }), params)).status).toBe(200);
  });
  it("applies to actions, and blocked ones change nothing", async () => {
    const { id, access } = await signIn();
    jar.set(ACCESS_COOKIE, access);
    for (let i = 0; i < 60; i++) await markNotificationsRead();
    await Notification.create({ userId: id, text: "New", href: "/candidate/reports" });
    await markNotificationsRead();
    expect(await Notification.countDocuments({ userId: id, readAt: null })).toBe(1);
    const fd = new FormData();
    fd.set("name", "Priya");
    expect(await profileAction(null, fd)).toMatchObject({ ok: false, message: expect.stringMatching(/Too many tries/) });
  });
});

describe("health", () => {
  it("asks the database once for many calls", async () => {
    const mongoose = (await import("mongoose")).default;
    const { GET } = await import("@/app/api/health/route");
    const { connectMongo } = await import("@/config/database");
    await connectMongo();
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
      const { connectMongo } = await import("@/config/database");
      await Promise.all([connectMongo(), connectMongo()]);
      return mongoose.connection.name;
    };
    const first = new URL(before).pathname.slice(1);
    expect(await use(before)).toBe(first);
    expect(await use(before.replace(first, `${first}_new`))).toBe(`${first}_new`);
    expect(await use(before)).toBe(first);
  });
});

describe("prices on the public page", () => {
  it("fall back to the checked-in texts when the database holds records this app can't show", async () => {
    // These are records of the admin panel, which this app reads only after step 3 of the guide.
    await CreditCost.collection.insertOne({ actionKey: "resume_analysis", credits: 20, status: "draft" } as never);
    await Plan.collection.insertOne({ key: "plus", name: "Plus", active: true } as never);
    const { plans, costs } = await getPublicPlans();
    expect(costs).toEqual(content.costs);
    expect(plans.map((p) => p.code)).toEqual(["free", "plus", "pro"]);
    expect((await getPlans()).map((p) => p.code)).toEqual(["free", "plus", "pro"]);
  });
  it("show a record with a missing list as an empty list", async () => {
    await CreditCost.collection.insertOne({ key: "skill_gap", label: "Skill gap analysis", credits: 5 } as never);
    await Plan.collection.insertOne({ code: "basic", kind: "plan", name: "Basic", active: true } as never);
    const { plans, costs } = await getPublicPlans();
    expect(costs).toEqual([{ key: "skill_gap", label: "Skill gap analysis", credits: 5, plans: [] }]);
    expect(plans).toEqual([{ code: "basic", kind: "plan", name: "Basic", pricePaise: null, monthlyCredits: null, features: [], voice: false }]);
  });
});
