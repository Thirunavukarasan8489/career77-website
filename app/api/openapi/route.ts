import { connection } from "next/server";
import { isProduction } from "@/config/env";
import { openApiDocument } from "@/utils/openapi";

export async function GET() {
  await connection();
  return isProduction ? new Response(null, { status: 404 }) : Response.json(openApiDocument());
}
