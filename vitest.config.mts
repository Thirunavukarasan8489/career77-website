import path from "node:path";
import { defineConfig } from "vitest/config";

const at = (p: string) => path.resolve(import.meta.dirname, p);

export default defineConfig({
  resolve: { alias: [{ find: "server-only", replacement: at("scripts/empty.js") }, { find: "next/cache", replacement: at("scripts/next-cache.js") }, { find: /^@\//, replacement: `${at(".")}/` }] },
  test: {
    env: { NODE_ENV: "test", SITE_URL: "http://localhost:3000", CASHFREE_APP_ID: "test-app", CASHFREE_SECRET: "test-secret-value", REDIS_URL: "", ANTHROPIC_API_KEY: "", S3_RESUME_BUCKET: "" },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { extends: true, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: ["tests/integration/mongo.ts"], testTimeout: 20_000 } },
    ],
  },
});
