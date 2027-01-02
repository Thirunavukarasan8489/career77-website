import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { expectNoSideScroll, readCode, shot, watch } from "./helpers";

/** Changes the account as the admin panel would. */
async function setStatus(email: string, status: string) {
  const db = await mongoose.createConnection(`mongodb://127.0.0.1:${process.env.E2E_DB_PORT ?? "3117"}/career77-e2e?directConnection=true`).asPromise();
  const { matchedCount } = await db.collection("candidates").updateOne({ email }, { $set: { status } });
  await db.close();
  expect(matchedCount).toBe(1);
}

test("a suspended candidate can finish the interview and nothing else", async ({ page }, info) => {
  test.setTimeout(120_000);
  const name = info.project.name;
  const problems = watch(page);
  const heading = page.getByRole("heading", { level: 1 }); // the page before stays in the document, hidden
  const email = `hold-${name}-${Date.now()}@example.com`;
  await page.emulateMedia({ colorScheme: "light" });

  await page.goto("/login");
  await page.getByLabel("Full name").fill("Ravi Iyer");
  await page.getByLabel("Email").fill(email);
  await page.getByText("AI processing", { exact: true }).click();
  await page.getByRole("button", { name: "Send verification code" }).click();
  await page.waitForURL("**/verify");
  await page.getByLabel("Digit 1 of 6").pressSequentially(await readCode(email));
  await page.waitForURL("**/candidate/onboarding");
  await expect(page.getByLabel("AI processing")).toBeChecked();
  await page.getByText("Student", { exact: true }).click();
  await page.getByLabel("Role you’re preparing for").fill("Frontend Developer");
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.waitForURL("**/candidate/resume");
  await page.goto("/candidate/on-hold");
  await expect(page).toHaveURL(/\/candidate\/dashboard$/);

  await page.goto("/candidate/interviews/new");
  await page.getByRole("button", { name: "Start now" }).click();
  await page.waitForURL("**/candidate/interviews/*/live");
  await setStatus(email, "suspended");

  for (const path of ["dashboard", "onboarding", "settings", "interviews/new"]) {
    await page.goto(`/candidate/${path}`);
    await expect(page).toHaveURL(/\/candidate\/on-hold$/);
  }
  await expect(heading).toHaveText("Your account is on hold.");
  await expect(page.locator("meta[name=robots]").first()).toHaveAttribute("content", /noindex/);
  await expectNoSideScroll(page);
  await shot(page, "on-hold", name);
  const size = page.viewportSize()!;
  for (const [width, height] of [[360, 740], [844, 390], [768, 1024], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await expectNoSideScroll(page);
    if (width < 900) await shot(page, `on-hold-${width}`, name);
  }
  await page.setViewportSize(size);
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await shot(page, "on-hold-dark", name);

  await page.getByRole("link", { name: "Finish my interview" }).click();
  await page.waitForURL("**/live");
  const question = await heading.textContent();
  await page.getByLabel(/Your answer/).fill("First I measured the page, then I split the bundle, and as a result it became fast.");
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(heading).not.toHaveText(question ?? "");

  await setStatus(email, "deletion_requested");
  await page.goto("/candidate/on-hold");
  await expect(heading).toHaveText("Your account will be deleted.");
  await shot(page, "on-hold-deletion", name);
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto("/candidate/on-hold");
  await expect(page).toHaveURL(/\/login/);
  expect(problems).toEqual([]);
});
