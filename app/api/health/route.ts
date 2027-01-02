import { connection } from "next/server";
import { connectDatabase } from "@/config/database";

const KEEP_MS = 5000;
let last: { at: number; isUp: Promise<boolean> } | undefined;

async function check(): Promise<boolean> {
  try {
    const m = await connectDatabase();
    await m.connection.db?.admin().ping();
    return true;
  } catch {
    return false;
  }
}

/** For the load balancer. It says only up or down, never which part or why. Anyone can call it, so the answer is kept for 5 seconds. */
export async function GET() {
  await connection();
  const now = Date.now();
  if (!last || now - last.at > KEEP_MS) last = { at: now, isUp: check() };
  const isUp = await last.isUp;
  return Response.json({ status: isUp ? "ok" : "down" }, { status: isUp ? 200 : 503, headers: { "cache-control": "no-store" } });
}
