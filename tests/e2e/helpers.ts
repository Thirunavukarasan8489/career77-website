import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";

/** Collects script errors and blocked resources. Every test ends by checking that there were none. */
export function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource.*(404|401|40\d)/.test(m.text())) problems.push(`console: ${m.text().slice(0, 400)}`);
  });
  return problems;
}

export async function shot(page: Page, name: string, project: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `test-results/screens/${project}-${name}.png`, fullPage: true });
}

export async function expectNoSideScroll(page: Page) {
  const { width, inner } = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, inner: document.documentElement.clientWidth }));
  expect(width, `page is ${width}px wide in a ${inner}px window`).toBeLessThanOrEqual(inner);
}

export async function readCode(email: string): Promise<string> {
  let code = "";
  await expect.poll(async () => {
    const text = await readFile(`.next/standalone/.data/outbox/email-${email.replace(/[^\w.-]+/g, "_")}.txt`, "utf8").catch(() => "");
    return (code = text.match(/\b\d{6}\b/)?.[0] ?? "");
  }).not.toBe("");
  return code;
}
