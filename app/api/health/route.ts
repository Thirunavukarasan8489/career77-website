import { connection } from "next/server";
import { connectMongo } from "@/db/mongo";
import { kv } from "@/db/redis";

/** For the load balancer. It says only up or down, never which part or why. */
export async function GET() {
  await connection();
  try {
    const m = await connectMongo();
    const [, redis] = await Promise.all([m.connection.db?.admin().ping(), kv().ping()]);
    if (!redis) throw new Error("redis");
    return Response.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "down" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
