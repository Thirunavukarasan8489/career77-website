import "server-only";
import { connection, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { connectDatabase } from "@/config/database";
import { getSessionFromRequest, isOnHold, onHoldError, type AuthSession } from "@/modules/auth/session";
import { readBody } from "./read-body";
import { verifyCsrf } from "./csrf";
import { AppError } from "@/utils/errors";
import { newRequestId } from "@/utils/ids";
import { logger } from "@/config/logger";
import { limitChanges, limitRoute, type LimitRule } from "./rate-limit";

type Auth = "required" | "none";

type Options<A extends Auth, B extends z.ZodType> = {
  auth: A;
  body?: B;
  limit?: LimitRule;
  /** Only for what a suspended candidate needs to finish a running interview. */
  allowOnHold?: boolean;
};
type Ctx<A extends Auth, B extends z.ZodType> = {
  req: NextRequest;
  body: z.infer<B>;
  session: A extends "required" ? AuthSession : null;
  params: Record<string, string>;
  requestId: string;
};

async function readJson(req: NextRequest): Promise<unknown> {
  const text = await readBody(req);
  if (text === null) throw new AppError(413, "TOO_LARGE", "That is too much data for one request.");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError(400, "INVALID_JSON", "The request could not be read.");
  }
}

/** Every /api/v1 handler goes through this: CSRF, auth, rate limit, validation, errors and logging. */
export function apiRoute<A extends Auth, B extends z.ZodType = z.ZodUndefined>(
  opts: Options<A, B>,
  handler: (ctx: Ctx<A, B>) => Promise<unknown>,
) {
  return async (req: NextRequest, context: { params: Promise<Record<string, string | string[] | undefined>> }): Promise<Response> => {
    await connection(); // API answers are never made at build time
    const requestId = newRequestId();
    const headers: Record<string, string> = { "x-request-id": requestId, "cache-control": "no-store" };
    const writes = req.method !== "GET" && req.method !== "HEAD";
    try {
      if (writes) verifyCsrf(req);
      await connectDatabase();

      const session = opts.auth === "required" ? await getSessionFromRequest(req) : null;
      if (opts.auth === "required" && !session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in again.");
      if (session && isOnHold(session.candidate) && !opts.allowOnHold) throw onHoldError();
      if (opts.limit) await limitRoute(opts.limit, req.headers, session?.candidateId ?? null);
      else if (writes) await limitChanges(req.headers, session?.candidateId ?? null);

      const body = (opts.body ? opts.body.parse(await readJson(req)) : undefined) as z.infer<B>;
      const params = (await context.params) as Record<string, string>;
      const data = await handler({ req, body, session: session as Ctx<A, B>["session"], params, requestId });
      if (data instanceof Response) {
        for (const [k, v] of Object.entries(headers)) if (!data.headers.has(k)) data.headers.set(k, v);
        return data;
      }
      return NextResponse.json({ data: data ?? null }, { headers });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return NextResponse.json({ error: { code: "INVALID_INPUT", message: "Please check the form.", fields: z.flattenError(err).fieldErrors, requestId } }, { status: 400, headers });
      }
      if (err instanceof AppError) {
        if (err.retryAfterSec) headers["retry-after"] = String(err.retryAfterSec);
        return NextResponse.json({ error: { code: err.code, message: err.publicMessage, requestId } }, { status: err.status, headers });
      }
      logger.error({ err, requestId, path: req.nextUrl.pathname }, "unhandled route error");
      return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Something went wrong. Please try again.", requestId } }, { status: 500, headers });
    }
  };
}
