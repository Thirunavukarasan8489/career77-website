import path from "node:path";
import { defineConfig } from "vitest/config";

const at = (p: string) => path.resolve(import.meta.dirname, p);

export default defineConfig({
  resolve: { alias: [{ find: "server-only", replacement: at("scripts/stubs/server-only.js") }, { find: "next/cache", replacement: at("scripts/stubs/next-cache.js") }, { find: /^@\//, replacement: `${at(".")}/` }] },
  test: {
    env: { NODE_ENV: "test", SITE_URL: "http://localhost:3000", CASHFREE_APP_ID: "test-app", CASHFREE_SECRET: "test-secret-value", ANTHROPIC_API_KEY: "", S3_RESUME_BUCKET: "" },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { extends: true, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: ["tests/integration/start-database.ts"], testTimeout: 20_000 } },
    ],
  },
});
