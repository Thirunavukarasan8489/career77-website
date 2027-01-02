import { expect, test } from "@playwright/test";
import { expectNoSideScroll, readCode, shot, watch } from "./helpers";

const ANSWER = "First I measured the page because it felt slow, then I split the bundle so that the chart loaded later, and as a result the table appeared at once. After that I added a check so it would basically stay fast.";

test("a candidate goes from sign-up to report", async ({ page, context }, info) => {
  test.setTimeout(240_000);
  const name = info.project.name;
  const phone = name === "phone";
  const problems = watch(page);
  const email = `${name}-${Date.now()}@example.com`;
  await page.emulateMedia({ colorScheme: "light" });

  await page.goto("/login?next=%2Fcandidate%2Fdashboard");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await page.getByLabel("Full name").fill("Priya Kumar");
  await page.getByLabel("Email").fill(email);
  await expect(page.getByLabel("AI processing")).not.toBeChecked();
  await expect(page.getByLabel("Voice recording")).not.toBeChecked();
  await shot(page, "sign-up", name);
  await page.getByRole("button", { name: "Send verification code" }).click();
  await page.waitForURL("**/verify");
  await shot(page, "verify", name);

  const code = await readCode(email);
  const first = page.getByLabel("Digit 1 of 6");
  await first.fill(code === "111111" ? "222222" : "111111");
  await expect(page.getByText(/4 tries left/)).toBeVisible();
  await first.pressSequentially(code);
  await page.waitForURL("**/candidate/onboarding");
  expect(await page.evaluate(() => document.cookie)).not.toMatch(/c77_(at|rt|otp)/);
  await page.getByLabel("Role you’re preparing for").fill("Frontend Developer");
  await page.getByText("Mid level").click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByText("Choose one.")).toBeVisible();
  await expect(page.getByLabel("Role you’re preparing for")).toHaveValue("Frontend Developer");
  await page.getByText("Professional", { exact: true }).click();
  await expect(page.getByText("Choose one.")).toBeHidden();
  await page.getByText("AI processing", { exact: true }).click();
  await expect(page.getByLabel("AI processing")).toBeChecked();
  await shot(page, "onboarding", name);
  await page.getByRole("button", { name: /Continue/ }).click();

  await page.waitForURL("**/candidate/resume");
  await shot(page, "resume-empty", name);
  await page.getByLabel("Resume file").setInputFiles("tests/e2e/cv.pdf");
  await expect(page.getByRole("article", { name: "Resume preview" })).toBeVisible({ timeout: 60_000 });
  await shot(page, "resume", name);
  await expectNoSideScroll(page);
  if (phone) {
    await page.getByRole("button", { name: /See \d suggestion/ }).click();
    await shot(page, "resume-sheet", name);
  }
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(page.getByRole("article", { name: "Resume preview" })).toContainText("Contributed to the dashboard");
  if (phone) await page.keyboard.press("Escape");
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 45_000 }), page.getByRole("button", { name: "Export PDF" }).click()]);
  expect(await download.failure()).toBeNull();

  await page.goto("/candidate/interviews/new");
  await expect(page.getByText("Uses up to 270 credits. You have 290.")).toBeVisible();
  await page.getByText("HR practice · 2 rounds · 12 min").click();
  await expect(page.getByText("Uses up to 110 credits. You have 290.")).toBeVisible();
  await page.getByText("Full interview · 6 rounds · 30 min").click();
  await shot(page, "interview-new", name);
  await page.getByRole("button", { name: "Start now" }).click();
  await page.waitForURL("**/candidate/interviews/*/live");
  await expect(page.locator("h1")).toContainText("“");
  await shot(page, "live", name);
  await expectNoSideScroll(page);
  for (let i = 0; i < 6; i++) {
    const before = await page.locator("h1").textContent();
    await page.getByLabel(/Your answer/).fill(ANSWER);
    await page.getByRole("button", { name: "Send answer" }).click();
    if (i < 5) await expect(page.locator("h1")).not.toHaveText(new RegExp(`^(…|${before?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})$`));
  }
  await page.waitForURL("**/candidate/reports/*", { timeout: 60_000 });
  await expect(page.getByText("A stronger sample answer")).toBeVisible();
  await shot(page, "report", name);
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Add weak skills to my roadmap" }).click();
  await expect(page.getByRole("link", { name: "See my roadmap" })).toBeVisible();

  for (const path of ["dashboard", "roadmap", "training", "training/error-handling", "interviews", "reports", "billing", "settings", "notifications"]) {
    await page.goto(`/candidate/${path}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await shot(page, path.replace("/", "-"), name);
    await expectNoSideScroll(page);
    const links = await page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href") ?? ""));
    if (path === "billing") {
      await expect(page.getByText("Free credits for signing up")).toBeVisible();
      await expect(page.getByText("−270")).toBeVisible();
      await expect(page.getByRole("button", { name: "Not on sale yet" })).toHaveCount(2); // no Cashfree keys here
    }
    expect(links.filter((href) => !/^\/(candidate\/|api\/v1\/)/.test(href)), `links on ${path} that leave the portal`).toEqual([]);
  }

  await page.goto("/candidate");
  await expect(page).toHaveURL(/\/candidate\/dashboard$/);
  const missing = await page.goto("/candidate/no-such-page");
  expect(missing?.headers()["x-robots-tag"]).toContain("noindex"); // a streamed page has already answered 200
  await expect(page.locator("h1")).toHaveText("We can’t find that page.");
  await expect(page.getByRole("navigation", { name: "Portal" })).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "portal-not-found", name);
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page).toHaveURL(/\/candidate\/dashboard$/);

  await page.goto("/candidate/settings");
  await page.getByText("Dark", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  for (const path of ["dashboard", "resume", "settings", "billing"]) {
    await page.goto(`/candidate/${path}`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await shot(page, `${path}-dark`, name);
  }

  // An expired access cookie is renewed without the candidate noticing.
  const cookies = await context.cookies();
  await context.clearCookies({ name: /c77_at/ });
  await page.goto("/candidate/reports");
  await expect(page).toHaveURL(/\/candidate\/reports$/);
  expect((await context.cookies()).find((c) => c.name.endsWith("c77_rt"))?.value).not.toBe(cookies.find((c) => c.name.endsWith("c77_rt"))?.value);

  await page.goto("/candidate/settings");
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto("/candidate/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fcandidate%2Fdashboard/);
  expect(problems).toEqual([]);
});
