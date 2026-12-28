import type { NextRequest } from "next/server";
import { env, isProduction } from "@/lib/env";
import { checkLocalUrl, readObject, writeLocal } from "@/server/storage/service";

/** Stands in for S3 signed URLs on a developer's machine. It answers 404 in production. */
const gone = () => new Response(null, { status: 404 });

export async function PUT(req: NextRequest) {
  const ok = isProduction ? null : checkLocalUrl("PUT", req.nextUrl.searchParams);
  if (!ok || ok.size > env.RESUME_MAX_MB * 1024 * 1024 || Number(req.headers.get("content-length")) !== ok.size) return gone();
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length !== ok.size) return gone();
  await writeLocal(ok.key, body);
  return new Response(null, { status: 200 });
}

export async function GET(req: NextRequest) {
  const ok = isProduction ? null : checkLocalUrl("GET", req.nextUrl.searchParams);
  if (!ok) return gone();
  const file = await readObject(ok.key).catch(() => null);
  if (!file) return gone();
  return new Response(new Uint8Array(file), { headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="career77.pdf"', "cache-control": "no-store" } });
}
