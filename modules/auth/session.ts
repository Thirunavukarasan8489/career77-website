import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import { cache } from "react";
import { connectDatabase, op } from "@/config/database";
import { Session } from "./session.model";
import { Candidate, type CandidateDoc } from "@/modules/candidate/candidate.model";
import { logger } from "@/config/logger";
import { ACCESS_COOKIE, ACCESS_TTL_SEC, REFRESH_COOKIE, REFRESH_TTL_SEC, SECURE_COOKIES } from "@/lib/cookies";
import { env } from "@/config/env";
import { AppError } from "@/utils/errors";
import { sha256 } from "@/utils/ids";
import { limitChanges } from "@/middleware/rate-limit";
import { newRefreshToken, readRefreshToken, signAccessToken, verifyAccessToken } from "./tokens";
import { candidatePath } from "@/lib/site";

export type AuthSession = { candidateId: string; sessionId: string; candidate: CandidateDoc };
export type Tokens = { access: string; refresh?: string; /** When the whole session ends. */ endsAt: Date };

/** Two tabs can refresh at the same moment. Within this window the losing tab is not treated as theft. */
const REUSE_GRACE_MS = 20_000;
const LAST_ACTIVE_STEP_MS = 3600_000;

/** Suspended, or waiting to be deleted. Such a candidate may only finish a running interview. */
export const isOnHold = (candidate: Pick<CandidateDoc, "status">) => candidate.status !== "active";

/** The admin panel shows and counts active candidates by this date. Once an hour is enough. */
async function saveLastActive(candidate: CandidateDoc): Promise<void> {
  const limit = new Date(Date.now() - LAST_ACTIVE_STEP_MS);
  if (isOnHold(candidate) || (candidate.lastActiveAt && candidate.lastActiveAt > limit)) return;
  await Candidate.updateOne({ _id: candidate._id }, { $set: { lastActiveAt: new Date() } }, { timestamps: false }).catch((err: unknown) => logger.error({ err }, "last visit not saved"));
}

async function load(token: string | undefined): Promise<AuthSession | null> {
  const claims = await verifyAccessToken(token);
  if (!claims) return null;
  await connectDatabase();
  const [session, candidate] = await Promise.all([
    Session.findOne({ _id: claims.sessionId, candidateId: claims.candidateId }).select("revokedAt expiresAt").lean(),
    Candidate.findById(claims.candidateId).select("-searchWords -suspensionReason").lean<CandidateDoc>(),
  ]);
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (!candidate || candidate.status === "deleted" || (candidate.tokenVersion ?? 0) !== claims.ver) return null;
  await saveLastActive(candidate);
  return { candidateId: String(candidate._id), sessionId: claims.sessionId, candidate };
}

export const getSessionFromRequest = (req: NextRequest) => load(req.cookies.get(ACCESS_COOKIE)?.value);

/** One lookup per render, however many components ask. */
const getSession = cache(async (): Promise<AuthSession | null> => load((await cookies()).get(ACCESS_COOKIE)?.value));

/** For portal pages. An expired access token goes through the refresh route, which ends at /login if it cannot help. */
export async function requirePage(opts: { onboarded?: boolean; allowOnHold?: boolean } = {}): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    const here = (await headers()).get("x-pathname") ?? candidatePath("/dashboard");
    redirect(`/api/v1/auth/refresh?next=${encodeURIComponent(here)}`);
  }
  if (isOnHold(session.candidate) && !opts.allowOnHold) redirect(candidatePath("/on-hold"));
  if (opts.onboarded !== false && !session.candidate.onboardedAt) redirect(candidatePath("/onboarding"));
  return session;
}

export const onHoldError = () => new AppError(403, "ACCOUNT_ON_HOLD", "Your account is on hold. Please contact support.");

/** For Server Actions. Every one of them changes something, so they share the limit for changes. */
export async function requireAction(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) throw new AppError(401, "UNAUTHENTICATED", "Your session ended. Please refresh the page.");
  if (isOnHold(session.candidate)) throw onHoldError();
  await limitChanges(await headers(), session.candidateId);
  return session;
}

export async function createSession(candidate: Pick<CandidateDoc, "_id" | "tokenVersion">, device: string): Promise<Required<Tokens>> {
  const doc = new Session({ candidateId: candidate._id, device: device.slice(0, 120), expiresAt: new Date(Date.now() + REFRESH_TTL_SEC * 1000), tokenHash: "pending" });
  const refresh = newRefreshToken(String(doc._id));
  doc.tokenHash = sha256(refresh);
  await doc.save();
  const access = await signAccessToken({ candidateId: String(candidate._id), sessionId: String(doc._id), ver: candidate.tokenVersion ?? 0 });
  return { access, refresh, endsAt: doc.expiresAt };
}

/** Swaps a refresh token for new tokens. Using an old one again ends the whole session family. */
export async function rotateSession(token: string | undefined): Promise<Tokens | null> {
  const parsed = readRefreshToken(token);
  if (!parsed || !token) return null;
  await connectDatabase();
  const hash = sha256(token);
  const next = newRefreshToken(parsed.sessionId);
  const now = new Date();

  const rotated = await Session.findOneAndUpdate(
    { _id: parsed.sessionId, tokenHash: hash, revokedAt: null, expiresAt: op({ $gt: now }) },
    { $set: { tokenHash: sha256(next), previousHash: hash, rotatedAt: now } },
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

  const candidate = await Candidate.findById(current.candidateId).select("tokenVersion status").lean();
  if (!candidate || candidate.status === "deleted") return null;
  const access = await signAccessToken({ candidateId: String(candidate._id), sessionId: parsed.sessionId, ver: candidate.tokenVersion ?? 0 });
  return { access, endsAt: current.expiresAt, refresh: rotated ? next : undefined };
}

export async function revokeSession(sessionId: string): Promise<void> {
  await Session.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: "logout" } });
}

export async function revokeAllSessions(candidateId: string): Promise<void> {
  await Promise.all([
    Session.updateMany({ candidateId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: "logout_all" } }),
    Candidate.updateOne({ _id: candidateId }, { $inc: { tokenVersion: 1 } }),
  ]);
}

const base = { httpOnly: true, sameSite: "lax", path: "/", secure: SECURE_COOKIES } as const;

export function setAuthCookies(res: NextResponse, tokens: Tokens): void {
  res.cookies.set(ACCESS_COOKIE, tokens.access, { ...base, maxAge: ACCESS_TTL_SEC });
  if (tokens.refresh) res.cookies.set(REFRESH_COOKIE, tokens.refresh, { ...base, maxAge: Math.max(1, Math.floor((tokens.endsAt.getTime() - Date.now()) / 1000)) });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", { ...base, maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...base, maxAge: 0 });
}

/** Redirects use the configured site address, because the request host can be a load balancer's. */
export const siteUrl = (path: string) => new URL(path, env.SITE_URL);
