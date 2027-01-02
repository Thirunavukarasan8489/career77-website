import { expect, test } from "@playwright/test";
import { expectNoSideScroll, shot, watch } from "./helpers";

const PAGES = { home: "/", "how-it-works": "/how-it-works", features: "/features", pricing: "/pricing", about: "/about", contact: "/contact", faq: "/faq", privacy: "/privacy-policy", terms: "/terms", login: "/login" };

for (const [name, path] of Object.entries(PAGES)) {
  test(`${name} page`, async ({ page }, info) => {
    const problems = watch(page);
    await page.emulateMedia({ colorScheme: "light" });
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    if (name !== "login") {
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      expect((await page.locator('meta[name="description"]').getAttribute("content"))?.length).toBeGreaterThan(50);
    } else await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await shot(page, name, info.project.name);
    await expectNoSideScroll(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await shot(page, `${name}-dark`, info.project.name);
    if (info.project.name === "phone") {
      await page.setViewportSize({ width: 360, height: 780 });
      await expectNoSideScroll(page);
    }
    expect(problems).toEqual([]);
  });
}

test("closed doors", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop");
  for (const path of ["/admin", "/api/admin/users", "/.env", "/.git/config", "/package.json", "/next.config.ts", "/no-such-page", "/candidates", "/dashboard", "/settings"]) expect((await request.get(path)).status(), path).toBe(404);
  for (const path of ["/candidate/dashboard", "/candidate/reports?page=2", "/candidate/no-such-page"]) {
    const gate = await request.get(path, { maxRedirects: 0 });
    expect(gate.status(), path).toBe(307);
    expect(gate.headers().location, path).toContain(`/login?next=${encodeURIComponent(path)}`);
  }
  expect((await request.get("/api/v1/me")).status()).toBe(401);
  expect((await request.post("/api/v1/auth/otp/send", { data: { mode: "login", identifier: "a@example.com" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  expect((await request.post("/api/webhooks/cashfree", { data: "{}" })).status()).toBe(401);
  const foreign = await request.get("/api/v1/me", { headers: { origin: "https://evil.example" } });
  expect(foreign.headers()["access-control-allow-origin"]).toBeUndefined();
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /candidate");
  expect(await (await request.get("/sitemap.xml")).text()).not.toMatch(/candidate|login/);
  const home = await request.get("/");
  expect(home.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(home.headers()["x-powered-by"]).toBeUndefined();
});

test("phone menu", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/");
  const menu = page.getByRole("button", { name: /menu/i });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /menu/i })).toHaveAttribute("aria-expanded", "false");
});

test("contact form", async ({ page }, info) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: /send message/i }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await page.getByLabel("Name").fill("Test Person");
  await page.getByLabel("Email").fill(`${info.project.name}@example.com`);
  await page.getByLabel("Message").fill("I have a question about my credits.");
  await page.getByRole("button", { name: /send message/i }).click();
  await expect(page.getByText(/Message sent/)).toBeVisible();
});
