import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import { cache } from "react";
import { connectMongo, op } from "@/config/database";
import { Session } from "./session.model";
import { User, type UserDoc } from "@/modules/candidate/user.model";
import { ACCESS_COOKIE, ACCESS_TTL_SEC, REFRESH_COOKIE, REFRESH_TTL_SEC, SECURE_COOKIES } from "@/lib/cookies";
import { env } from "@/config/env";
import { AppError } from "@/utils/errors";
import { sha256 } from "@/utils/ids";
import { limitWrites } from "@/middleware/rate-limit";
import { newRefreshToken, readRefreshToken, signAccessToken, verifyAccessToken } from "./tokens";
import { candidatePath } from "@/lib/site";

export type AuthSession = { userId: string; sessionId: string; user: UserDoc };
export type Tokens = { access: string; refresh?: string };

/** Two tabs can refresh at the same moment. Within this window the losing tab is not treated as theft. */
const REUSE_GRACE_MS = 20_000;

async function load(token: string | undefined): Promise<AuthSession | null> {
  const claims = await verifyAccessToken(token);
  if (!claims) return null;
  await connectMongo();
  const [session, user] = await Promise.all([
    Session.findOne({ _id: claims.sessionId, userId: claims.userId }).select("revokedAt expiresAt").lean(),
    User.findById(claims.userId).lean<UserDoc>(),
  ]);
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (!user || user.deletedAt || user.tokenVersion !== claims.ver) return null;
  return { userId: String(user._id), sessionId: claims.sessionId, user };
}

export const getSessionFromRequest = (req: NextRequest) => load(req.cookies.get(ACCESS_COOKIE)?.value);

/** One lookup per render, however many components ask. */
export const getSession = cache(async (): Promise<AuthSession | null> => load((await cookies()).get(ACCESS_COOKIE)?.value));

/** For portal pages. An expired access token goes through the refresh route, which ends at /login if it cannot help. */
export async function requirePage(opts: { onboarded?: boolean } = {}): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    const here = (await headers()).get("x-pathname") ?? candidatePath("/dashboard");
    redirect(`/api/v1/auth/refresh?next=${encodeURIComponent(here)}`);
  }
  if (opts.onboarded !== false && !session.user.onboardedAt) redirect(candidatePath("/onboarding"));
  return session;
}

/** For Server Actions. Every one of them changes something, so they share the limit for changes. */
export async function requireAction(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) throw new AppError(401, "UNAUTHENTICATED", "Your session ended. Please refresh the page.");
  await limitWrites(await headers(), session.userId);
  return session;
}

export async function createSession(user: Pick<UserDoc, "_id" | "tokenVersion">, device: string): Promise<Required<Tokens>> {
  const doc = new Session({ userId: user._id, device: device.slice(0, 120), expiresAt: new Date(Date.now() + REFRESH_TTL_SEC * 1000), tokenHash: "pending" });
  const refresh = newRefreshToken(String(doc._id));
  doc.tokenHash = sha256(refresh);
  await doc.save();
  const access = await signAccessToken({ userId: String(user._id), sessionId: String(doc._id), ver: user.tokenVersion });
  return { access, refresh };
}

/** Swaps a refresh token for new tokens. Using an old one again ends the whole session family. */
export async function rotateSession(token: string | undefined): Promise<Tokens | null> {
  const parsed = readRefreshToken(token);
  if (!parsed || !token) return null;
  await connectMongo();
  const hash = sha256(token);
  const next = newRefreshToken(parsed.sessionId);
  const now = new Date();

  const rotated = await Session.findOneAndUpdate(
    { _id: parsed.sessionId, tokenHash: hash, revokedAt: null, expiresAt: op({ $gt: now }) },
    { $set: { tokenHash: sha256(next), previousHash: hash, rotatedAt: now, expiresAt: new Date(now.getTime() + REFRESH_TTL_SEC * 1000) } },
  ).lean();

  const current = rotated ?? (await Session.findById(parsed.sessionId).lean());
  if (!current || current.revokedAt || current.expiresAt < now) return null;

  if (!rotated) {
    const justRotated = current.previousHash === hash && current.rotatedAt && now.getTime() - current.rotatedAt.getTime() < REUSE_GRACE_MS;
    if (!justRotated) {
      await Session.updateOne({ _id: current._id }, { $set: { revokedAt: now, revokedReason: "refresh_reuse" } });
      return null;
    }
  }

  const user = await User.findById(current.userId).select("tokenVersion deletedAt").lean();
  if (!user || user.deletedAt) return null;
  const access = await signAccessToken({ userId: String(user._id), sessionId: parsed.sessionId, ver: user.tokenVersion });
  return rotated ? { access, refresh: next } : { access };
}

export async function revokeSession(sessionId: string): Promise<void> {
  await Session.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: "logout" } });
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await Promise.all([
    Session.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: "logout_all" } }),
    User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }),
  ]);
}

const base = { httpOnly: true, sameSite: "lax", path: "/", secure: SECURE_COOKIES } as const;

export function setAuthCookies(res: NextResponse, tokens: Tokens): void {
  res.cookies.set(ACCESS_COOKIE, tokens.access, { ...base, maxAge: ACCESS_TTL_SEC });
  if (tokens.refresh) res.cookies.set(REFRESH_COOKIE, tokens.refresh, { ...base, maxAge: REFRESH_TTL_SEC });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", { ...base, maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...base, maxAge: 0 });
}

/** Redirects use the configured site address, because the request host can be a load balancer's. */
export const siteUrl = (path: string) => new URL(path, env.SITE_URL);
