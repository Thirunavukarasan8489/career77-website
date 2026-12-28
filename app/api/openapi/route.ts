import { connection } from "next/server";
import { isProduction } from "@/lib/env";
import { openApiDocument } from "@/server/shared/openapi";

export async function GET() {
  await connection();
  return isProduction ? new Response(null, { status: 404 }) : Response.json(openApiDocument());
}
