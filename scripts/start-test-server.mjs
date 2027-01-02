import { spawn } from "node:child_process";
import { cp } from "node:fs/promises";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import testData from "./test-data.json" with { type: "json" };

/** Serves the production build (`npm run build` first) on a throwaway database. No outside service is called. */
const port = process.env.E2E_PORT ?? "3100";
/** Fixed, so that a test can change a record as the admin panel would. */
const dbPort = Number(process.env.E2E_DB_PORT ?? "3117");
const root = ".next/standalone";
await Promise.all([
  cp(".next/static", `${root}/.next/static`, { recursive: true }),
  cp("assets", `${root}/assets`, { recursive: true }),
]);
const db = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" }, instanceOpts: [{ port: dbPort, launchTimeout: 60_000 }] });
const { connection } = await mongoose.connect(db.getUri("career77-e2e"));
await connection.collection("subscriptionPlans").insertMany(testData.plans);
await connection.collection("creditPacks").insertMany(testData.packs);
await connection.collection("creditCosts").insertMany(testData.costs);
await mongoose.disconnect();
const services = ["ANTHROPIC_API_KEY", "S3_RESUME_BUCKET", "SES_FROM", "SMS_SENDER_ID", "TURNSTILE_SECRET", "CASHFREE_APP_ID", "CASHFREE_SECRET"];
const app = spawn(process.execPath, ["server.js"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    ...Object.fromEntries(services.map((name) => [name, ""])),
    NODE_ENV: "production",
    LOCAL_PREVIEW: "1",
    PORT: port,
    HOSTNAME: "localhost",
    SITE_URL: `http://localhost:${port}`,
    MONGODB_URI: db.getUri("career77-e2e"),
    LOG_LEVEL: "warn",
  },
});
const stop = async () => {
  app.kill();
  await db.stop();
  process.exit(0);
};
app.on("exit", stop);
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
