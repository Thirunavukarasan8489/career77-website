import { MongoMemoryReplSet } from "mongodb-memory-server";

/** A throwaway replica set for the whole run, so the tests use real transactions and never touch another database. */
export default async function setup() {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" }, instanceOpts: [{ launchTimeout: 60_000 }] });
  process.env.TEST_MONGO_URI = db.getUri();
  return () => db.stop();
}
