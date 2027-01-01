import { mkdir } from "node:fs/promises";
import { MongoMemoryReplSet } from "mongodb-memory-server";

/** A local replica set on port 27018, because credits and payments use transactions. Data stays in .data/mongo. */
const dbPath = ".data/mongo";
await mkdir(dbPath, { recursive: true });
const db = await MongoMemoryReplSet.create({ replSet: { name: "rs0", storageEngine: "wiredTiger" }, instanceOpts: [{ port: 27018, dbPath, storageEngine: "wiredTiger", launchTimeout: 60_000 }] });
console.log("MongoDB is ready: MONGODB_URI=mongodb://127.0.0.1:27018/career77-website?replicaSet=rs0");
process.on("SIGINT", async () => {
  await db.stop({ doCleanup: false });
  process.exit(0);
});
