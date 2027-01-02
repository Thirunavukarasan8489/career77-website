import { defineConfig } from "@playwright/test";

const port = process.env.E2E_PORT ?? "3100";
const local = !process.env.CI;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 2,
  retries: local ? 0 : 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, channel: local && process.platform === "win32" ? "msedge" : undefined, trace: "retain-on-failure", reducedMotion: "reduce" } as never,
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: "node scripts/start-test-server.mjs", url: `http://localhost:${port}/api/health`, reuseExistingServer: local, timeout: 120_000 },
});
