import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { ACCESS_TTL_SEC } from "@/lib/cookies";
import { env } from "@/config/env";
import { hmac, randomToken, safeEqual } from "@/utils/ids";

const key = () => new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const ISSUER = "career77-web";

export type AccessClaims = { candidateId: string; sessionId: string; ver: number };

export function signAccessToken(c: AccessClaims): Promise<string> {
  return new SignJWT({ accountType: "candidate", sid: c.sessionId, ver: c.ver })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(c.candidateId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(key());
}

export async function verifyAccessToken(token: string | undefined): Promise<AccessClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"], issuer: ISSUER });
    if (payload.accountType !== "candidate" || typeof payload.sub !== "string" || typeof payload.sid !== "string" || typeof payload.ver !== "number") return null;
    return { candidateId: payload.sub, sessionId: payload.sid, ver: payload.ver };
  } catch {
    return null;
  }
}

/**
 * Refresh tokens carry the session id and our signature. A token we signed that is no longer the current one
 * must have been used before, which is how reuse is detected without storing every old hash.
 */
export function newRefreshToken(sessionId: string): string {
  const body = `${sessionId}.${randomToken(32)}`;
  return `${body}.${hmac(env.JWT_ACCESS_SECRET, `rt:${body}`)}`;
}

export function readRefreshToken(token: string | undefined): { sessionId: string } | null {
  const parts = (token ?? "").split(".");
  const [sid, rand, sig] = parts;
  if (parts.length !== 3 || !sid || !rand || !sig || !/^[0-9a-f]{24}$/.test(sid)) return null;
  return safeEqual(sig, hmac(env.JWT_ACCESS_SECRET, `rt:${sid}.${rand}`)) ? { sessionId: sid } : null;
}
