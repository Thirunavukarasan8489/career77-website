# Career77 Public Website + Candidate Portal: Next.js Full-Stack Spec

Handoff for building the public website **and** the candidate portal, frontend and backend, as **one Next.js project**.

- **Design source:** canvas "Career77 website screens".
  - Laptop: pages "V3 · Petrol + Saffron (light)" and "V3 · Petrol + Saffron (dark)".
  - Phone: page "Petrol + Saffron · Mobile (light & dark)".
- **This app:** Next.js 16 (App Router, **no `src/` folder**), React 19, TypeScript (strict), Tailwind CSS v4, MongoDB (Mongoose), Redis + BullMQ.
- **Separate app (later):** the admin portal (React + Vite, see `career77-admin-ui-dev-spec.md`). It uses the **same MongoDB database**.
- **Theme:** Petrol + Saffron (`career77-theme.md`). Client approval of the theme is not recorded yet.
- **Status:** design reference. All names, figures and prices in the designs are sample data.

> **Stack change: flagged.** The proposal lists a separate Node.js + Express API. For the public site and candidate portal, the backend now lives **inside this Next.js app** (Route Handlers and Server Actions).
>
> The proposal's other rules still apply: MongoDB, Redis/BullMQ, S3, Cashfree, AWS Mumbai, JWT in HTTP-only cookies, the AI gateway, OpenAPI docs and module boundaries.
>
> Three parts **cannot** run inside Next.js request handlers and stay as separate processes from the same repo (section 4):
> - background workers
> - the real-time voice gateway
> - the admin portal's API

> **Assumptions to confirm**
> - The production domain is written as `career77.in`. Replace it with the real domain.
> - Plan prices, credit costs, upload limits, support reply time and data retention periods are **not defined yet**. Keep them in config or the database, not in code.

---

## 1. Project rules (from the proposal)

1. **Candidate-focused only:** no job listings, applications, recruiter or employer features.
2. **No invented resume facts:** resume AI never invents experience, skills, education, achievements or projects. It asks the candidate for missing data.
3. **The application runs the interview:** rounds, question limits, timing and transitions are controlled by the app, not the LLM.
4. **Scores teach, they don't predict:** scores are learning indicators, not predictions of hiring outcomes. Show this text wherever a score appears.
5. **Credits:** the balance comes from an auditable ledger.
   - Reserve, then settle.
   - Idempotency keys, so a retry never double-charges.
   - Eligible failures are reversed automatically.
6. **Payments (Cashfree):**
   - Verify signatures on the server.
   - Webhooks are authenticated and idempotent.
   - A browser redirect is never proof of payment.
7. **Privacy (DPDP Act 2023):** separate consent for AI processing and for voice recording. Recording is **off by default**. Never log resume content, tokens or unnecessary personal data. Production data never goes to staging.
8. **Server only:** AI calls and payment checks run only on the server (Route Handlers, Server Actions, workers), never in client components.

---

## 2. Versions and tooling

| Item | Choice | Note |
|---|---|---|
| Node.js | 22 LTS | Pin it in `.nvmrc` and `engines`. |
| Next.js | latest **16.x** patch | Next.js ships monthly security releases. Apply each one within a week. |
| React | 19 | Enable the React Compiler. |
| TypeScript | 5.x, `strict`, `noUncheckedIndexedAccess` | |
| Styling | Tailwind CSS v4 | Tokens as CSS variables (section 6). |
| Database | MongoDB (Atlas or managed replica set) + **Mongoose 8** | Atlas Vector Search for embeddings. No PostgreSQL. |
| Cache / queues | Redis + **ioredis** + **BullMQ** | |
| Validation | **Zod** | One schema per input, shared by forms, Server Actions and Route Handlers. |
| Auth tokens | **jose** (JWT) | Works in the Node runtime and in `proxy.ts`. |
| API docs | `@asteasolutions/zod-to-openapi` | Generated from the same Zod schemas. Served only in development and staging. |
| Logging | **pino** with `redact` | |
| Package manager | pnpm (commit the lockfile) | |
| Tests | Vitest, Testing Library, Playwright, `mongodb-memory-server` | |

All Route Handlers that touch MongoDB or Redis use the **Node.js runtime**, never Edge: `export const runtime = "nodejs"` (the default).

---

## 3. Folder structure (App Router, no `src/`)

> **Changed:** the folders `server/` and `db/` no longer exist. The current structure is in `CLAUDE.md`. Paths such as `server/...`, `db/...` and `lib/env.ts` in this document are the old ones.

```text
career77-web/
├── app/                                   # routes only: thin files that call server/
│   ├── layout.tsx  globals.css  not-found.tsx  error.tsx  global-error.tsx
│   ├── robots.ts  sitemap.ts  manifest.ts  opengraph-image.tsx  icon.svg
│   ├── maintenance/page.tsx
│   │
│   ├── (marketing)/                       # public, static, indexed
│   │   ├── layout.tsx                     # SiteNav (hamburger on phones) + SiteFooter
│   │   ├── page.tsx                       # /
│   │   ├── how-it-works/page.tsx  features/page.tsx  pricing/page.tsx
│   │   ├── about/page.tsx  contact/page.tsx  faq/page.tsx
│   │   └── privacy-policy/page.tsx  terms/page.tsx
│   │
│   ├── (auth)/                            # public, noindex
│   │   ├── layout.tsx
│   │   ├── login/page.tsx                 # sign up / log in tabs
│   │   └── verify/page.tsx                # email OTP
│   │
│   ├── (portal)/                          # signed-in candidates, noindex, dynamic
│   │   ├── layout.tsx                     # checks session; AppBar (≥1100px) / BottomTabs (<1100px)
│   │   ├── onboarding/  dashboard/  notifications/  settings/
│   │   ├── resume/  resume/[versionId]/
│   │   ├── interviews/  interviews/new/  interviews/[id]/live/
│   │   ├── reports/  reports/[id]/
│   │   ├── roadmap/  training/  training/[moduleId]/
│   │   └── billing/  billing/return/      # return page polls verified status
│   │
│   └── api/
│       ├── v1/                            # JSON API for client islands, polling, uploads, streams
│       │   ├── auth/otp/send/route.ts
│       │   ├── auth/otp/verify/route.ts
│       │   ├── auth/refresh/route.ts
│       │   ├── auth/logout/route.ts
│       │   ├── me/route.ts
│       │   ├── resumes/upload-url/route.ts          # presigned S3 PUT
│       │   ├── resumes/[id]/route.ts
│       │   ├── resumes/[id]/suggestions/[sid]/route.ts
│       │   ├── interviews/route.ts                  # create (reserves credits)
│       │   ├── interviews/[id]/turn/route.ts        # text turn, SSE stream
│       │   ├── interviews/[id]/end/route.ts
│       │   ├── reports/[id]/route.ts
│       │   ├── credits/route.ts                     # balance + ledger page
│       │   ├── payments/orders/route.ts             # create Cashfree order
│       │   ├── payments/orders/[id]/route.ts        # verified status (polled)
│       │   └── contact/route.ts
│       ├── webhooks/cashfree/route.ts               # signature-verified, idempotent
│       ├── health/route.ts
│       └── openapi/route.ts                         # development and staging only
│
├── server/                                # all business logic, server-only
│   ├── shared/
│   │   ├── route.ts                       # handler wrapper: validation, auth, rate limit, errors
│   │   ├── errors.ts  logger.ts  rate-limit.ts  idempotency.ts  csrf.ts  ids.ts
│   ├── auth/            { otp.ts, tokens.ts, session.ts, service.ts, schemas.ts, actions.ts }
│   ├── candidate/       { service.ts, schemas.ts, actions.ts }
│   ├── resume/          { service.ts, parser.ts, schemas.ts, actions.ts }
│   ├── interview/       { engine.ts, planner.ts, service.ts, schemas.ts }   # app controls rounds
│   ├── ai-gateway/      { client.ts, prompts/, models.ts, guard.ts }        # only place that calls Claude
│   ├── skills/  roadmap/  training/
│   ├── subscription/    { plans.ts, service.ts }
│   ├── credits/         { ledger.ts, service.ts }                           # reserve / settle / reverse
│   ├── payment/         { cashfree.ts, service.ts, webhook.ts }
│   ├── notification/    { email.ts (SES), templates/ }
│   ├── analytics/  support/  audit/
│   └── index.ts                           # nothing; import modules directly
│
├── db/
│   ├── mongo.ts                           # cached Mongoose connection
│   ├── redis.ts                           # ioredis client
│   ├── models/                            # shared with the admin API later (section 4.3)
│   │   ├── user.ts  consent.ts  resume.ts  resumeVersion.ts  interview.ts  report.ts
│   │   ├── creditLedger.ts  subscription.ts  plan.ts  payment.ts  webhookEvent.ts
│   │   ├── idempotencyKey.ts  roadmap.ts  trainingModule.ts  notification.ts  auditLog.ts
│   ├── indexes.ts                         # createIndexes at deploy, not at request time
│   └── migrations/                        # migrate-mongo scripts (one owner for schema changes)
│
├── jobs/                                  # separate long-running process (same repo)
│   ├── queues.ts                          # queue names + typed payloads
│   ├── worker.ts                          # entry: `node dist/jobs/worker.js`
│   └── processors/  resumeParse.ts  resumeAnalyse.ts  interviewReport.ts  skillGap.ts
│                    roadmap.ts  pdfExport.ts  email.ts  invoice.ts  paymentReconcile.ts
│
├── components/  ui/  marketing/  portal/  interview/  seo/
├── lib/         env.ts  env.client.ts  seo.ts  utils.ts  api-client.ts (browser fetch helper)
├── content/     faq.json  legal/*.mdx
├── public/      images/  og/
├── proxy.ts                               # Next 16 (was middleware.ts): CSP nonce, session gate, noindex
├── next.config.ts  tsconfig.json  eslint.config.mjs  postcss.config.mjs
├── Dockerfile  docker-compose.yml         # dev: mongo, redis, localstack (S3)
├── .env.example  .gitignore  .gitleaks.toml  package.json
```

Rules:
- **`app/` stays thin.** A page, Route Handler or Server Action validates input, calls one `server/<module>` service and returns. It holds no business logic.
- **Every file in `server/`, `db/` and `jobs/`** starts with `import "server-only"`, except the worker entry. ESLint blocks importing them from any `"use client"` file.
- **Modules talk through services, not models.** For example, `interview` calls `credits.service.reserve()`; it never writes `creditLedger` directly.
- **Components:** Server Components by default. Use `"use client"` only for interactive islands: forms, tabs, hamburger, theme toggle, live interview, payment polling.

### 3.1 Server Actions or Route Handlers

| Use | For |
|---|---|
| **Server Actions** (`server/<module>/actions.ts`) | Form submits from our own pages: onboarding, profile, settings, consent, accept/reject suggestion, contact |
| **Route Handlers** (`app/api/v1/**`) | Client polling (payment status, report ready), presigned uploads, SSE streaming (text interview), logout/refresh, anything the future mobile app will call |
| **Route Handler, public** (`app/api/webhooks/**`) | Cashfree webhooks: raw body, signature check, no session |
| **BullMQ jobs** (`jobs/`) | Anything over ~2 seconds, or that must survive a restart: parsing, AI analysis, reports, PDFs, emails, invoices, reconciliation |

---

## 4. What runs outside the Next.js request cycle

### 4.1 Background worker (`jobs/worker.ts`)
- This is a separate Node process using the same code (`server/`, `db/`). Run it as a second container from the same Docker image: `CMD ["node","dist/jobs/worker.js"]`.
- Route Handlers only **enqueue** jobs and return a job ID. The UI polls the status or gets notified.
- Retries use exponential backoff. A job that finally fails calls `credits.reverse()` so the candidate gets the credits back automatically.

### 4.2 Real-time voice
- Next.js Route Handlers can't host WebSocket servers. Use **one** of these:
  - **(A) A managed real-time voice provider:** WebRTC, with server-issued short-lived tokens from `/api/v1/interviews/[id]/voice-token`. This is the recommended route.
  - **(B) A small voice gateway service** in the same repo (`voice/` folder, Node + `ws`), deployed separately.
- Either way:
  - The **interview engine stays in `server/interview`**, so the app controls rounds, limits and timing.
  - Speech-to-text and text-to-speech run server-side.
  - Recording is off unless the candidate gave voice-recording consent.
- Text interviews run fully in Next.js, using SSE streaming from `interviews/[id]/turn`.

### 4.3 Admin portal (later, same database)
- **Admin API:** the Vite admin app is static and needs an API. The recommended option is a **separate admin API service** (Express or a second small Next.js app) that reuses `db/models`. That keeps admin endpoints, 2FA and RBAC off the public app.
- **Shared models:** keep `db/` free of Next.js imports so it can move into a shared package (pnpm workspace) when the admin build starts.
- **One owner for schema changes:** all migrations live in `db/migrations`, and both apps deploy against the same schema version.
- **Collection ownership:**
  - Candidate-side collections (users, resumes, interviews, reports, ledger, payments) are written by this app.
  - Admin-side collections (plans, templates, question bank, training content, CMS) are written by the admin API and read here.
  - Admin credit adjustments go through the same `credits` ledger rules and are audit-logged.

---

## 5. Routes and screens

| Screen (canvas) | Route | Render | Index? |
|---|---|---|---|
| Home | `/` | Static | Yes |
| How it works | `/how-it-works` | Static | Yes |
| Features | `/features` | Static | Yes |
| Pricing | `/pricing` | Static, revalidated by tag when plans change | Yes |
| About | `/about` | Static | Yes |
| Contact | `/contact` | Static + Server Action | Yes |
| FAQ | `/faq` | Static | Yes |
| Privacy policy / Terms | `/privacy-policy`, `/terms` | Static | Yes |
| 404 / error / maintenance | — | Static | No |
| Sign up / Log in | `/login` | Static shell | No |
| OTP | `/verify` | Dynamic | No |
| Dashboard | `/dashboard` | Dynamic | No |
| Resume Guide | `/resume` | Dynamic | No |
| Live interview | `/interviews/[id]/live` | Client island | No |
| Report | `/reports/[id]` | Dynamic | No |

The canvas shows 13 of the 14 public and auth screens. The remaining portal screens (39 in total) reuse the same components and patterns.

---

## 6. Design: match the Petrol + Saffron canvas exactly

### 6.1 Colour tokens (light and dark)

```css
/* app/globals.css */
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

:root {
  --surface: #F5F9F8;  --muted: #E3EEED;  --card: #FFFFFF;
  --text: #132426;     --text-var: #475C5E;
  --primary: #0F5257;  --primary-hover: #0B3F43;  --on-primary: #FFFFFF;
  --accent: #96580A;   --on-accent: #FFFFFF;      --accent-soft: #F2B455;
  --outline: #CDDDDC;  --error: #B0122B;  --success: #1F6B1F;
  color-scheme: light;
}
[data-theme="dark"] {
  --surface: #0E1718;  --muted: #1D2D2F;  --card: #152223;
  --text: #E3EFEE;     --text-var: #A3B9B9;
  --primary: #6FC9C4;  --primary-hover: #8FD6D2;  --on-primary: #0B2526;
  --accent: #F2B455;   --on-accent: #2A1A03;      --accent-soft: rgb(242 180 85 / .6);
  --outline: #30474A;  --error: #FF9DA6;  --success: #A6DB7A;
  color-scheme: dark;
}

@theme inline {
  --color-surface: var(--surface);  --color-muted: var(--muted);  --color-card: var(--card);
  --color-text: var(--text);        --color-text-var: var(--text-var);
  --color-primary: var(--primary);  --color-primary-hover: var(--primary-hover);
  --color-on-primary: var(--on-primary);
  --color-accent: var(--accent);    --color-on-accent: var(--on-accent);  --color-accent-soft: var(--accent-soft);
  --color-outline: var(--outline);  --color-error: var(--error);  --color-success: var(--success);

  --font-heading: var(--font-source-sans), "Source Sans 3", sans-serif;
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;

  --radius-card: 24px;   --radius-panel: 28px;   --radius-hero: 32px;
  --radius-chip: 999px;  --radius-input: 18px;
  --breakpoint-sm: 700px;  --breakpoint-md: 760px;  --breakpoint-lg: 980px;  --breakpoint-xl: 1100px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
```

### 6.2 Type, spacing and shapes (taken from the canvas files)

| Item | Value |
|---|---|
| Heading font | **Source Sans 3**, weights 600, 700, 800 (load only these through `next/font/google`) |
| Body font | System stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (no download) |
| Headline sizes | `clamp()`, matching each artboard. Home hero is about 40px on phones and about 88px on laptops, weight 800, tight letter-spacing |
| Body | 16–17px, line-height 1.5; never below 16px on inputs |
| Card radius | 24px (cards), 28px (panels), 32px (hero and feature tiles), full pill for chips and buttons |
| Content width | 1200px (website), 1360px (portal), 24px side padding (16px on phones) |
| Headline highlight | Primary-coloured words with a saffron underline: `box-shadow: inset 0 -0.2em 0 var(--accent-soft)` |
| Saffron | Small highlights only: credits dot, Top up / upgrade, headline underline. Never large fills |
| Error / success | Always text **plus** an icon |

### 6.3 How to match the design exactly
1. **Use the canvas files as the reference:** build each screen from its artboard (`V13*.dc.html` light, `V14*.dc.html` dark, `PL*`/`PD*` phone frames) and copy spacing, radii and sizes.
2. **Build the shared UI first:** Button, Chip, Card, Tabs, ScoreRing, ProgressBar, SkillBar, RoundStepper, Orb, CaptionBox, ControlDock, PlanCard, FaqItem, SiteNav, AppBar, BottomTabs. Then assemble pages from them.
3. **Compare screenshots:** Playwright takes screenshots at **390 × 844** and **1440 × 900**, in light and dark, for every screen. Compare them with the approved artboards before review, and keep them as baselines afterwards.
4. **Use tokens only:** no raw hex values in components. ESLint flags `#[0-9a-f]{3,6}` in `.tsx` files.

### 6.4 Theme switching
- **Default:** follow the device (`prefers-color-scheme`).
- **Settings toggle:** Light / Dark / System, stored in a `theme` cookie.
- **No flash of the wrong theme:** `app/layout.tsx` reads the cookie and sets `data-theme` on `<html>`. For "System", a tiny nonce'd inline script sets it before the first paint.

---

## 7. Mobile first (most users are on phones)

Build and review **phone first**: 390px is the design width, 360px is the minimum supported.

| Width | Layout (breakpoints taken from the canvas) |
|---|---|
| < 700px | Single column, 16px side padding, full-width buttons in forms, bottom tab bar in the portal |
| ≥ 700px | Two-column card grids where the design shows them |
| ≥ 760px | Website nav shows full links (hamburger below this) |
| ≥ 980px | Three-column grids, side panels next to content (Resume, Report) |
| ≥ 1100px | Portal AppBar with tabs; laptop layouts as drawn at 1440px |

**Website nav (< 760px):**
- Logo plus a hamburger button. The button uses `aria-expanded`, Esc closes the menu, focus is trapped while it's open, and the menu closes when a route changes.
- The menu holds all links plus Log in and Start free, in a full-width panel.

**Portal nav (< 1100px):** a fixed bottom tab bar replaces the scrolling tab row on the canvas.
- Tabs: Home, Resume, Interviews, Reports, More (Roadmap, Training, Billing, Settings).
- Padding uses `env(safe-area-inset-bottom)`, the active tab is in primary colour, and each tab is 56px tall.
- The credits chip and notifications stay in a slim top bar.

**Live interview on phones:**
- The round stepper becomes a 6-segment bar.
- The orb is 160px, with captions below it.
- The control dock is fixed to the bottom: mute, pause, switch to text, end.
- The transcript opens as a bottom sheet.
- The screen stays awake while the interview runs (Wake Lock API, if supported).

**Resume Guide on phones:** sections become a horizontal chip list, the resume preview is full width, and the suggestion panel opens as a bottom sheet with Accept / Edit / Reject.

**Forms:**
- Use the right `inputmode` and `autocomplete` (`email`, `one-time-code` for OTP).
- The OTP field accepts paste and the SMS/email autofill code.
- Keep the primary button visible above the keyboard (`dvh` units, not `vh`).

**Touch:** targets at least 44 × 44px, no hover-only actions, and swipe-friendly lists.

**Checks:**
- Test at 360, 390, 412, 768, 1024, 1280 and 1440px.
- Run Lighthouse with a mid-range Android profile (4× CPU slowdown, slow 4G).
- Test on at least one real Android device and one iPhone.

---

## 8. Performance (target: main page under 2.5 s on 4G)

| Budget | Target |
|---|---|
| LCP (phone, 4G) | ≤ 2.5 s |
| INP | ≤ 200 ms |
| CLS | ≤ 0.05 |
| JS on marketing pages | ≤ 120 KB gzipped first load |
| API p95 (simple reads) | ≤ 300 ms |
| Lighthouse (phone) | Performance ≥ 90, SEO 100, Accessibility ≥ 95, Best practices 100 |

**Rendering**
1. **Static marketing pages:** prerender at build time. Plan, FAQ and CMS changes call `revalidateTag()` from a signed webhook.
2. **Server Components first:** no client state libraries on marketing pages.
3. **Code splitting:** `next/dynamic` for heavy client parts (voice SDK, charts, PDF preview), loaded only where they're used.

**Assets**

4. **Fonts:** load only Source Sans 3 (600/700/800) through `next/font`. Body text uses the system font, so nothing extra downloads.
5. **Images:** `next/image` with `width`, `height` and `sizes`, served as AVIF/WebP. Only the hero image gets `priority`. Illustrations are inline SVG.

**Server and data**

6. **Fast database:**
   - One cached Mongoose connection per process (section 9.1).
   - Indexes for every query, created at deploy time.
   - `.lean()` on reads, and projections that select only the fields a page needs.
7. **Cache hot reads in Redis:** plans, session lookups, credit balance (invalidated on every ledger write).
8. **Slow work goes to BullMQ.** Requests never wait on AI analysis, PDFs or emails.

**Delivery**

9. **CloudFront in front:**
   - `/_next/static/*` gets a one-year `immutable` cache.
   - Portal HTML and `/api/*` get `private, no-store`.
10. **Third-party scripts:** captcha loads only on forms that need it, and analytics uses `lazyOnload`.
11. **Bundle budget:** `@next/bundle-analyzer` runs in CI, and the build fails if the marketing budget is exceeded.
12. **Deploy:** `output: "standalone"` Docker image on the app servers behind the ALB (AWS Mumbai). Workers run as separate containers from the same image.

---

## 9. Backend inside Next.js

### 9.1 Database connection (`db/mongo.ts`)

```ts
import "server-only";
import mongoose from "mongoose";
import { env } from "@/lib/env";

type Cached = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const g = globalThis as unknown as { __mongo?: Cached };
const cached: Cached = g.__mongo ?? (g.__mongo = { conn: null, promise: null });

mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true); // blocks $-operator injection in query filters

export async function connectMongo(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;
  cached.promise ??= mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    autoIndex: env.NODE_ENV !== "production", // production indexes come from db/indexes.ts at deploy
  });
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null; // let the next request retry
    throw err;
  }
  return cached.conn;
}
```

### 9.2 Route Handler wrapper (`server/shared/route.ts`)

Every `app/api/v1/**/route.ts` uses this, so validation, auth, rate limits, errors and logging behave the same everywhere.

```ts
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { connectMongo } from "@/db/mongo";
import { getSessionFromRequest, type Session } from "@/server/auth/session";
import { rateLimit, type LimitRule } from "@/server/shared/rate-limit";
import { verifyCsrf } from "@/server/shared/csrf";
import { AppError } from "@/server/shared/errors";
import { logger } from "@/server/shared/logger";
import { newRequestId } from "@/server/shared/ids";

type Options<B extends z.ZodTypeAny> = {
  auth?: "required" | "optional" | "none";
  body?: B;
  limit?: LimitRule;            // e.g. { key: "otp-send", max: 10, windowSec: 3600, by: "ip" }
};

type Ctx<B extends z.ZodTypeAny> = {
  req: NextRequest;
  body: z.infer<B>;
  session: Session | null;
  params: Record<string, string>;
  requestId: string;
};

export function route<B extends z.ZodTypeAny = z.ZodUndefined>(
  opts: Options<B>,
  handler: (ctx: Ctx<B>) => Promise<unknown>,
) {
  return async (req: NextRequest, { params }: { params: Promise<Record<string, string>> }) => {
    const requestId = newRequestId();
    try {
      if (req.method !== "GET" && req.method !== "HEAD") verifyCsrf(req); // Origin check + double-submit token
      await connectMongo();

      const session = opts.auth === "none" ? null : await getSessionFromRequest(req);
      if (opts.auth === "required" && !session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in again.");

      if (opts.limit) await rateLimit(opts.limit, req, session);

      const body = opts.body ? opts.body.parse(await req.json().catch(() => ({}))) : undefined;
      const data = await handler({ req, body, session, params: await params, requestId });
      return NextResponse.json({ data }, { headers: { "x-request-id": requestId, "cache-control": "no-store" } });
    } catch (err) {
      if (err instanceof ZodError) {
        return NextResponse.json({ error: { code: "INVALID_INPUT", fields: err.flatten().fieldErrors, requestId } }, { status: 400 });
      }
      if (err instanceof AppError) {
        return NextResponse.json({ error: { code: err.code, message: err.publicMessage, requestId } }, { status: err.status });
      }
      logger.error({ err, requestId, path: req.nextUrl.pathname }, "unhandled route error");
      return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Something went wrong.", requestId } }, { status: 500 });
    }
  };
}
```

Example:

```ts
// app/api/v1/auth/otp/send/route.ts
import { route } from "@/server/shared/route";
import { sendOtpSchema } from "@/server/auth/schemas";
import { sendOtp } from "@/server/auth/service";

export const POST = route(
  { auth: "none", body: sendOtpSchema, limit: { key: "otp-send", max: 10, windowSec: 3600, by: "ip" } },
  async ({ body, req }) => sendOtp(body, req), // also checks Turnstile and a per-email limit inside
);
```

### 9.3 Session and tokens (`server/auth/tokens.ts`, `session.ts`)

- **Access token:** JWT signed with `jose` (HS256 from `JWT_ACCESS_SECRET`, or EdDSA if the admin API must verify it too). It lives 15 minutes and holds `sub`, `accountType: "candidate"`, `sid` (session ID) and `ver`.
- **Refresh token:** a random 32 bytes. **Only its SHA-256 hash** is stored in the `sessions` collection, with user, device, expiry and family. It lives 30 days and is rotated on every use.
- **Reuse detection:** if an old refresh token is used again, every session in that family is revoked.
- **Cookies:** `__Host-c77_at` and `__Host-c77_rt`, with `HttpOnly; Secure; SameSite=Lax; Path=/` and no `Domain` (the `__Host-` prefix forces this). Nothing is stored in `localStorage`.
- **Portal gate:** `proxy.ts` only checks whether a session cookie exists and redirects to `/login?next=…` if not. Each Route Handler, Server Action and the `(portal)/layout.tsx` then verifies the JWT and loads the user. **The server code is the real gate.**
- **Safe redirects:** validate `next` as a relative path that starts with `/` and not `//` (no open redirects).

### 9.4 OTP (`server/auth/otp.ts`)
- A 6-digit code from `crypto.randomInt`.
- Stored in Redis as `HMAC-SHA256(code, OTP_PEPPER)` with a 5-minute expiry.
- A wrong code counts against 5 attempts, then the OTP is locked.
- 60-second resend cooldown. Limits: 3 sends per 15 minutes per email, 10 per hour per IP.
- Sent through **AWS SES** from the client's domain (SPF, DKIM, DMARC).
- The reply is the same whether or not the email exists.
- Turnstile or reCAPTCHA is verified on the server before sending.

### 9.5 Credits: reserve, then settle (`server/credits/service.ts`)

```ts
import "server-only";
import mongoose from "mongoose";
import { CreditLedger } from "@/db/models/creditLedger";
import { IdempotencyKey } from "@/db/models/idempotencyKey";
import { AppError } from "@/server/shared/errors";

// The balance is always derived from the ledger. A cached balance in Redis is a read-only optimisation.
export async function getBalance(userId: string): Promise<number> {
  const [row] = await CreditLedger.aggregate<{ total: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), status: { $in: ["posted", "reserved"] } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return row?.total ?? 0;
}

/** Reserve credits before an AI step. Calling again with the same key returns the same reservation. */
export async function reserve(userId: string, amount: number, reason: string, idempotencyKey: string) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const existing = await IdempotencyKey.findOne({ key: idempotencyKey, userId }).session(session).lean();
      if (existing) return existing.result as { reservationId: string };

      const balance = await getBalanceInSession(userId, session);
      if (balance < amount) throw new AppError(402, "INSUFFICIENT_CREDITS", "You don't have enough credits for this.");

      const [entry] = await CreditLedger.create(
        [{ userId, type: "ai_consumption", amount: -amount, status: "reserved", reason, idempotencyKey }],
        { session },
      );
      const result = { reservationId: String(entry._id) };
      await IdempotencyKey.create([{ key: idempotencyKey, userId, result }], { session });
      return result;
    });
  } finally {
    await session.endSession();
  }
}

/** The AI step succeeded: make the reservation final. */
export const settle = (reservationId: string) =>
  CreditLedger.updateOne({ _id: reservationId, status: "reserved" }, { $set: { status: "posted", settledAt: new Date() } });

/** The AI step failed for an eligible reason: release the reservation (the candidate gets the credits back). */
export const reverse = (reservationId: string, why: string) =>
  CreditLedger.updateOne({ _id: reservationId, status: "reserved" }, { $set: { status: "reversed", reversedAt: new Date(), reversalReason: why } });

async function getBalanceInSession(userId: string, session: mongoose.ClientSession) {
  const [row] = await CreditLedger.aggregate<{ total: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), status: { $in: ["posted", "reserved"] } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]).session(session);
  return row?.total ?? 0;
}
```

- **Indexes:** `{ userId: 1, createdAt: -1 }` on the ledger, and a unique `{ key: 1, userId: 1 }` on idempotency keys (TTL 48 hours).
- **Idempotency key:** the browser sends an `Idempotency-Key` header (a UUID per user action) on AI requests, so a retried request never charges twice.
- **Ledger types:** `plan_allocation`, `ai_consumption`, `refund`, `admin_adjustment`, `expiry`, `purchase`. Entries are never deleted or edited, except a reservation's status.
- **Stuck reservations:** a job in `jobs/` reverses any reservation still open after 30 minutes.

### 9.6 Cashfree payments
1. `POST /api/v1/payments/orders` checks the plan on the server, creates the Cashfree order with the **server's** price (never a price from the browser), and saves `payment {status: "created"}`.
2. The browser opens Cashfree checkout. The return page at `/billing/return` **polls** `GET /api/v1/payments/orders/[id]`. It never grants anything itself.
3. `POST /api/webhooks/cashfree` handles the result:
   - Read the **raw body** (`await req.text()`).
   - Verify `x-webhook-signature` = Base64(HMAC-SHA256(`x-webhook-timestamp` + rawBody, client secret)) with `crypto.timingSafeEqual`.
   - Reject timestamps older than 5 minutes.
   - Store the event in `webhookEvents` (unique on the Cashfree event ID). If it's already there, return 200 and do nothing.
   - Then, in a transaction: payment `paid`, subscription active, credits granted (`plan_allocation` or `purchase`), and an invoice job enqueued.
4. A reconcile job calls Cashfree's order status API for payments stuck in `created` or `pending`.

> Check the signature format and API version against the current Cashfree Payments docs before coding. Pin the `x-api-version` header.

### 9.7 AI gateway (`server/ai-gateway`)
- This is the **only** module that calls Claude. The API key lives on the server only.
- **Model choice by task:** Haiku 5.5 for fast or simple tasks, Sonnet 5.5 for analysis and reports. Check the current model IDs and pricing before coding, and keep the IDs in config.
- Each call: reserve credits, call the model with a timeout and retries, then settle (or reverse on an eligible failure).
- Prompts are versioned in `prompts/`, and usage and cost are logged per call **without** the prompt text or resume content.
- Resume text and candidate answers go into the prompt as **data**, clearly separated from instructions (prompt-injection guard).
- Resume prompts must refuse to add facts and must return "ask the candidate" items for missing data.

---

## 10. SEO, meta and Open Graph

### 10.1 `app/layout.tsx`

```tsx
import type { Metadata, Viewport } from "next";
import { Source_Sans_3 } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const heading = Source_Sans_3({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-source-sans", display: "swap" });
const SITE = "https://career77.in"; // replace with the real domain

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Career77 — AI interview coach and resume guide", template: "%s | Career77" },
  description:
    "Practise real interviews with an AI coach in voice or text, improve your resume without invented facts, and close skill gaps with a personal roadmap.",
  applicationName: "Career77",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website", url: SITE, siteName: "Career77", locale: "en_IN",
    title: "Career77 — AI interview coach and resume guide",
    description: "AI mock interviews, resume guidance and skill roadmaps for job seekers in India.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Career77 AI interview coach" }],
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // for the bottom tab bar's safe-area padding
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F9F8" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1718" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value; // "light" | "dark" | undefined (system)
  return (
    <html lang="en-IN" data-theme={theme === "dark" || theme === "light" ? theme : undefined} className={heading.variable} suppressHydrationWarning>
      <body className="bg-surface text-text font-sans antialiased">{children}</body>
    </html>
  );
}
```

### 10.2 Per page
- **Marketing pages:** each exports `metadata` with a unique title, a 140–160-character description, `alternates.canonical` and Open Graph title, description and URL. Pricing and Features get their own `opengraph-image.tsx`.
- **Hidden from search:** the `(auth)` and `(portal)` layouts export `robots: { index: false, follow: false }`. `proxy.ts` also sets `X-Robots-Tag: noindex` on `/api/*`.

### 10.3 `robots.ts` and `sitemap.ts`

```ts
// app/robots.ts
import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/resume", "/interviews", "/reports", "/roadmap", "/training", "/billing", "/settings", "/notifications", "/onboarding", "/login", "/verify"] }],
    sitemap: "https://career77.in/sitemap.xml",
  };
}
```

```ts
// app/sitemap.ts
import type { MetadataRoute } from "next";
const SITE = "https://career77.in";
const pages = ["", "/how-it-works", "/features", "/pricing", "/about", "/contact", "/faq", "/privacy-policy", "/terms"];
export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((p) => ({ url: `${SITE}${p}`, lastModified: new Date(), changeFrequency: "monthly", priority: p === "" ? 1 : 0.7 }));
}
```

### 10.4 Structured data and page rules
- **Home:** `Organization` + `WebSite`.
- **FAQ:** `FAQPage` built from the same `content/faq.json` as the page.
- **Pricing:** `Product` / `Offer` only once real prices exist. **Never** add ratings or reviews unless they're real and shown on the page.
- **Escaping:** JSON-LD is rendered with `<` escaped (`JSON.stringify(data).replace(/</g, "\\u003c")`).
- **Page structure:** one `<h1>` per page, headings in order, semantic landmarks, `alt` text on images, `aria-hidden` on decorative SVG.
- **URLs:** lowercase and hyphenated, no trailing slash. Pick one host (`career77.in` or `www`) and 301-redirect the other.

---

## 11. Security checklist (your 18 items)

Everything below now happens **inside this Next.js app** unless marked **Admin API** (the later service).

### 1. Hide API keys and secrets
- Secrets live in **AWS Secrets Manager / SSM**, injected at runtime. They never go in the repo, the Docker image or `public/`.
- Only `NEXT_PUBLIC_*` values reach the browser. Allowed: site URL, Turnstile site key, analytics ID. **Never** keys or secrets.
- The Claude key, Cashfree secret, JWT secrets, OTP pepper and Mongo/Redis credentials are read only in `server/`, `db/` and `jobs/` (all `server-only`).
- **Check:** after `pnpm build`, `grep -rEi "secret|sk-|mongodb\+srv|BEGIN PRIVATE" .next/static` should find nothing.

### 2. Check environment variables

```ts
// lib/env.ts
import "server-only";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  SITE_URL: z.string().url(),
  MONGODB_URI: z.string().startsWith("mongodb"),
  REDIS_URL: z.string().startsWith("redis"),
  JWT_ACCESS_SECRET: z.string().min(48),
  OTP_PEPPER: z.string().min(32),
  CSRF_SECRET: z.string().min(32),
  TURNSTILE_SECRET: z.string().min(10),
  AWS_REGION: z.literal("ap-south-1"),
  S3_RESUME_BUCKET: z.string().min(3),
  SES_FROM: z.string().email(),
  CASHFREE_APP_ID: z.string().min(5),
  CASHFREE_SECRET: z.string().min(10),
  CASHFREE_ENV: z.enum(["sandbox", "production"]),
  ANTHROPIC_API_KEY: z.string().min(20),
  AI_MODEL_FAST: z.string().min(3),      // set from current model IDs, not hard-coded
  AI_MODEL_ANALYSIS: z.string().min(3),
  REVALIDATE_SECRET: z.string().min(32),
});

export const env = schema.parse(process.env); // the app refuses to start if anything is missing or malformed
```

- `lib/env.client.ts` validates `NEXT_PUBLIC_*` separately. `.env.example` lists every variable with no values.
- **Separate everything per environment:** development, staging and production each have their own database, Redis, keys and Cashfree mode (`sandbox` outside production). Production data never goes to staging.

### 3. Protect admin routes
- **No admin routes in this app.** `proxy.ts` returns 404 for `/admin*` and `/api/admin*`, so nobody can probe for them.
- **Admin API (later):** admin JWT (a different signing key), completed 2FA, RBAC `module:action` on every route, audit logs, stricter rate limits, and an optional WAF IP allowlist on `admin.career77.in`.
- **Candidate tokens are rejected everywhere admin:** they carry `accountType: "candidate"`, and the admin API rejects them.

### 4. Implement proper authentication
- Email OTP plus JWT in `__Host-` HTTP-only cookies, with rotating refresh tokens and reuse detection (sections 9.3–9.4).
- Logout clears the cookies and revokes the session in MongoDB. "Sign out everywhere" in Settings revokes every session for the user.
- **Check:** `document.cookie` shows no auth cookies, and a replayed refresh token signs the whole session family out.

### 5. Validate user access
- Every query is scoped to the signed-in user: `Resume.findOne({ _id, userId: session.userId })`. **Never** `findById(id)` alone.
- Ownership checks live in the `server/<module>` services, so Server Actions and Route Handlers can't skip them.
- Plan gates (e.g. voice interviews on Pro) are checked on the server too, not only hidden in the UI.
- **Check:** automated tests request another user's resume, report, interview and payment IDs. Every one must return 404.

### 6. Sanitize forms and prevent XSS
- One Zod schema per input, `.strict()` (unknown fields rejected), with max lengths on every string. The same schema runs in the browser and on the server.
- React escapes output. ESLint bans `dangerouslySetInnerHTML`, except in the JSON-LD component.
- If CMS rich text is ever rendered, sanitise it on the server with `isomorphic-dompurify` using an allow-list.
- **Resume uploads:**
  - Presigned S3 PUT, limited to PDF/DOCX by content type and size.
  - The worker checks magic bytes before parsing and rejects macros and embedded scripts.
  - Files stay private and are read only through short-lived signed URLs.
- Strict CSP (item 10) is the second line of defence.

### 7. Add rate limiting
- `server/shared/rate-limit.ts` uses Redis (a fixed or sliding window with `INCR` + `EXPIRE`) so limits hold across all app servers. It's applied by the route wrapper and inside Server Actions.

| Action | Limit (starting values) |
|---|---|
| Send OTP | 3 per 15 min per email, 10 per hour per IP |
| Verify OTP | 5 tries per code, then a 15-minute lock |
| Refresh token | 30 per hour per session |
| Contact form | 5 per hour per IP + Turnstile |
| AI actions | Per user per minute, plus credits reserved first |
| Create payment order | 10 per hour per user |

- **Edge:** an AWS WAF rate rule on CloudFront/ALB (e.g. 2,000 requests per 5 minutes per IP) plus AWS managed rule sets.
- A blocked request gets `429`, a `Retry-After` header and a friendly message.

### 8. Secure API endpoints
- **Every `/api/v1` route uses the `route()` wrapper:** HTTPS only, CSRF check on writes, Zod on body/query/params, auth check, rate limit and generic errors with a request ID. No stack traces or Mongo errors ever reach the browser.
- **Body size:** a JSON body limit (reject anything over 100 KB in the wrapper). Files never pass through Next.js; they go straight to S3 by presigned URL.
- **Webhooks:** signature-verified, timestamp-checked and idempotent (section 9.6).
- **OpenAPI:** `/api/openapi` runs only when `NODE_ENV !== "production"`.

### 9. Review CORS settings
- The site, portal and API share one origin, so **don't enable CORS at all**. Without `Access-Control-Allow-Origin` headers, browsers block cross-site reads.
- **Writes:** check `Origin` against `SITE_URL` on every POST/PATCH/DELETE (part of `verifyCsrf`).
- **Webhooks:** no CORS needed (server-to-server).
- **Future mobile app:** native apps don't use CORS. Give them a separate token flow when the mobile app is in scope.
- **Check:** `curl -H "Origin: https://evil.example" -I https://career77.in/api/v1/me` must return no `Access-Control-Allow-Origin`.

### 10. Add security headers

```ts
// next.config.ts
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=(self)" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  reactCompiler: true,
  productionBrowserSourceMaps: false,
  serverExternalPackages: ["mongoose", "argon2"],
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default nextConfig;
```

```ts
// proxy.ts  (Next.js 16; this was middleware.ts in Next 15)
import { NextResponse, type NextRequest } from "next/server";

const PORTAL = /^\/(dashboard|resume|interviews|reports|roadmap|training|billing|settings|notifications|onboarding)(\/|$)/;

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (/^\/(api\/)?admin(\/|$)/.test(pathname)) return new NextResponse(null, { status: 404 });

  if (PORTAL.test(pathname) && !req.cookies.has("__Host-c77_at") && !req.cookies.has("__Host-c77_rt")) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self' https://*.amazonaws.com`, // S3 presigned uploads; add the voice provider when chosen
    `media-src 'self' blob:`,
    `frame-src https://challenges.cloudflare.com https://*.cashfree.com`,
    `object-src 'none'`, `base-uri 'self'`, `form-action 'self' https://*.cashfree.com`, `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ].join("; ");

  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|api/webhooks).*)" }],
};
```

- **CSP domains:** narrow `connect-src` to the exact S3 bucket host. Confirm the Cashfree checkout domains and the voice provider domains before launch.
- **Check:** [securityheaders.com](https://securityheaders.com) grades A or better, and no page shows CSP errors in the console.

### 11. Disable production debug mode
- **Production servers:** run only `next build` + `node server.js` (standalone) with `NODE_ENV=production`. Never run `next dev` on a server.
- **No debug output:**
  - No source maps in the browser.
  - No `X-Powered-By` header.
  - The OpenAPI route is off.
  - Mongoose `debug` is off.
  - ESLint `no-console` allows only `warn` and `error`.
- **Logging (pino):**
  - JSON logs to CloudWatch.
  - `redact` covers `req.headers.cookie`, `authorization`, `*.otp`, `*.token`, `*.password`, `resume.*` and `answer.*`.
  - Never log resume content, OTPs, tokens or unnecessary personal data.

### 12. Update vulnerable dependencies
- Dependabot or Renovate runs weekly, and immediately for advisories. Apply Next.js security releases within a week.
- CI runs `pnpm audit --prod --audit-level=high`, which fails the build on high or critical findings. Pin versions and commit the lockfile.

### 13. Remove unused packages
- `pnpm dlx knip` in CI reports unused files, exports and dependencies. Remove what it finds before each release.
- Prefer built-ins (`fetch`, `crypto`, `next/font`, `next/image`) over extra packages.

### 14. Check for exposed files
- **`.gitignore`:** `.env*` (except `.env.example`), `*.pem`, `*.key`, `.next/`, `coverage/` and `*.log`.
- **Docker image:** copies only `.next/standalone`, `.next/static`, `public` and the worker build. It runs as a non-root user.
- **Check:** after deploy, these must return 404: `/.env`, `/.git/config`, `/package.json`, `/next.config.ts`, `/_next/static/**/*.map` and `/api/openapi`.
- **S3 buckets:** Block Public Access on, encryption on, resumes reachable only through signed URLs that expire in 5 minutes.

### 15. Secure database access
- **MongoDB:**
  - Reached only from server code (Node runtime). It's in a **private network** (VPC peering / PrivateLink) with TLS required.
  - The IP access list holds only the app and worker servers.
- **Separate database users** per app and per environment, with least privilege:
  - The `web` user reads and writes candidate collections and reads admin-owned collections.
  - The future `admin` user gets its own role.
  - The `analytics` user is read-only.
- **Redis:** AUTH + TLS, private subnet only.
- **Injection:** `sanitizeFilter` + `strictQuery` + Zod, and never pass raw request objects into queries.
- **Backups:** automated backups with point-in-time recovery, and the restore is tested before launch.

### 16. Hash passwords properly
- **Candidates have no passwords** (email OTP). OTPs and refresh tokens are stored only as hashes (HMAC / SHA-256).
- **Admin passwords (Admin API, later):** **Argon2id** (`argon2` package: memory ≥ 19 MiB, iterations ≥ 2, parallelism 1).
  - Minimum length 12, with a breached-password check.
  - Reset tokens are random, stored hashed, single-use and expire in 30 minutes.
  - "Forgot password" shows the same message for any email.

### 17. Scan Git history for leaked secrets
- **Pre-commit and CI:** a gitleaks hook, plus `gitleaks detect --source . --log-opts="--all" --redact` in CI.
- **Before handover:** a full-history scan with `trufflehog git file://. --only-verified`.
- **If a secret leaks:** rotate it first, then clean the history with `git filter-repo` (with the team's agreement).
- **GitHub:** turn on secret scanning and push protection.

### 18. Run a security audit

| Check | Tool |
|---|---|
| Dependencies | `pnpm audit`, Dependabot |
| Code | `eslint-plugin-security`, Semgrep (`p/owasp-top-ten`, `p/nextjs`, `p/typescript`) |
| Secrets | gitleaks, trufflehog |
| Headers and TLS | securityheaders.com, SSL Labs (A+) |
| Dynamic scan | OWASP ZAP baseline against staging |
| Manual | IDOR, auth bypass, OTP brute force, CSRF, open redirect, file-upload abuse, webhook replay, credit double-spend, race conditions on reserve |
| AI | Prompt injection through resume text, malicious documents, no invented resume facts |
| Privacy | DPDP consent flows, data export and deletion, log redaction |

Record the results and fixes in a security review doc before go-live.

---

## 12. Accessibility (WCAG 2.1 AA)
- **Contrast:** use the token pairs from the theme doc; all pass AA (lowest 4.79:1).
- **Keyboard:** visible focus rings, and everything works by keyboard: hamburger, bottom tabs, tabs, FAQ accordion, OTP boxes and interview controls.
- **Interview:** the orb and voice waves are decorative (`aria-hidden`). Captions are real text in `aria-live="polite"`.
- **Forms:** every input has a label, and errors are text plus an icon, linked with `aria-describedby`.
- **Motion:** respect `prefers-reduced-motion`.

---

## 13. CI pipeline (each pull request)
1. `pnpm install --frozen-lockfile`
2. `pnpm lint && pnpm typecheck`
3. `pnpm test` (Vitest, with `mongodb-memory-server` for services) and `pnpm build`
4. `pnpm audit --prod --audit-level=high`, `knip`, `gitleaks`
5. Playwright on **390 × 844** and **1440 × 900**, light and dark:
   - Home, Pricing, Login → OTP, Dashboard, Resume, Interview, Report
   - plus screenshot comparison against the baselines
6. Lighthouse CI (phone profile) on Home, Pricing and FAQ
7. Deploy to staging (Cashfree sandbox), then manual approval before production

---

## 14. Definition of done (per screen)
- [ ] Matches the Petrol + Saffron artboards in light and dark, at 390px and 1440px
- [ ] No horizontal scroll from 360px to 1920px; touch targets ≥ 44px
- [ ] Unique title, description, canonical and OG tags (marketing pages), or `noindex` (auth and portal pages)
- [ ] Server Component by default; client code only where interaction needs it
- [ ] Inputs validated with Zod on the client and server; ownership checked in the service
- [ ] Loading, empty and error states built
- [ ] Keyboard and screen-reader pass; AA contrast in both themes
- [ ] No secrets in client bundles; no `console.log`
- [ ] Lighthouse phone budget met (marketing pages)

---

## 15. Open items

| Item | Needed for |
|---|---|
| Production domain | SEO, cookies, CSP |
| Plan prices and credit allocations | Pricing page, orders, `Offer` structured data |
| Credit cost per AI feature | Reserve amounts |
| Resume upload size limit (the design shows 5 MB as a sample) | Upload validation |
| Support reply time (the Contact page shows a placeholder) | Contact page |
| Data retention periods | Privacy policy, deletion jobs |
| Voice approach: managed provider or own gateway (section 4.2) | Live voice interview |
| Admin API approach (section 4.3) | Admin portal build |
| Theme approval (Petrol + Saffron) | Final build |
| Legal review of the privacy policy and terms | Launch |
