import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, CSRF_COOKIE, REFRESH_COOKIE } from "@/lib/cookies";
import { buildCsp } from "@/lib/security-policy";
import { isProduction } from "@/config/env";
import { candidatePath, isCandidatePath } from "@/lib/site";
import { isValidCsrfToken, newCsrfToken } from "@/middleware/csrf";

const AUTH = /^\/(login|verify)(\/|$)/;

/** A first filter only. Every page, action and API route checks the session again on the server. */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (/^\/(api\/)?admin(\/|$)/i.test(pathname)) return new NextResponse(null, { status: 404 });

  const portal = isCandidatePath(pathname);
  const hasRefresh = req.cookies.has(REFRESH_COOKIE);
  const go = (path: string) => {
    const url = req.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    return url;
  };
  if (pathname === candidatePath()) return NextResponse.redirect(go(candidatePath("/dashboard")));
  // Only page loads are redirected. A Server Action POST answers for itself.
  if (portal && req.method === "GET" && !req.cookies.has(ACCESS_COOKIE)) {
    const url = go(hasRefresh ? "/api/v1/auth/refresh" : "/login");
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (pathname === "/login" && req.method === "GET" && hasRefresh) return NextResponse.redirect(go(candidatePath("/dashboard")));

  const nonce = portal || pathname === "/verify" ? Buffer.from(crypto.randomUUID()).toString("base64") : null;
  const csp = buildCsp(nonce);

  const headers = new Headers(req.headers);
  // Overwritten or removed so a visitor cannot supply their own values.
  headers.set("x-pathname", pathname + search);
  if (nonce) headers.set("x-nonce", nonce);
  else headers.delete("x-nonce");
  if (nonce) headers.set("content-security-policy", csp); // Next.js reads the nonce for its own scripts from here
  else headers.delete("content-security-policy");

  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  if (portal || AUTH.test(pathname)) {
    res.headers.set("x-robots-tag", "noindex, nofollow");
    if (!isValidCsrfToken(req.cookies.get(CSRF_COOKIE)?.value)) {
      res.cookies.set(CSRF_COOKIE, newCsrfToken(), { sameSite: "lax", secure: isProduction, path: "/", maxAge: 30 * 24 * 3600 });
    }
  }
  return res;
}

// Left out: files, webhooks, and uploads to the local stand-in for S3, which are larger than the proxy accepts.
export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|icon.svg|opengraph-image|api/webhooks|api/v1/dev-storage).*)" }],
};
