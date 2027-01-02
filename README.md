# Career77 website and candidate portal

Public website, sign-up and candidate portal in one Next.js 16 app, with a separate worker for background jobs. The full specification is in [career77-web-dev-spec.md](docs/career77-web-dev-spec.md) and the screens are in [docs/](docs/).

## Run it locally

Node 24 is the supported version (see `.nvmrc`).

```bash
npm install
cp .env.example .env.local     # works as it is for development
npm run dev:db                 # a MongoDB replica set on port 27018. Leave it open and use a second window
npm run db:test-data           # once: invented plans, prices and costs
npm run dev                    # http://localhost:3000
```

If `dev:db` does not start after an update of `mongodb-memory-server`, its data in `.data/mongo` is from an older MongoDB. Delete that folder to start with an empty one.

MongoDB must be a replica set, also on your computer, because credits and payments use transactions. Without one, signing up stops with an error. Set `MONGODB_URI=mongodb://127.0.0.1:27018/career77-website?replicaSet=rs0`.

Without plans and costs in the database, new candidates get no free credits and the AI tools stay closed. Plans and costs are made in the admin panel. Until both apps share a database, `npm run db:test-data` adds invented ones. It runs only on an empty database on this computer.

Services without a real value are replaced by a local stand-in. None of these exist in production:

| Service | Stand-in |
|---|---|
| Email and SMS | Written to `.data/outbox/`. Your sign-in code is in `email-latest.txt` |
| S3 | Files in `.data/storage/` |
| Worker | Jobs run straight after the request. Production needs `npm run worker` |
| Claude | Fixed sample rules. Pages show a "sample" notice |
| Cashfree | Payments are switched off until sandbox keys are set |

`docker compose up -d` starts real MongoDB and S3 (localstack) instead.

## Commands

| Command | Purpose |
|---|---|
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Unit and integration tests, on a throwaway database |
| `npm run test:e2e` | Browser tests on phone and desktop. Run `npm run build` first. Starts its own server and database |
| `npm run build`, `npm start` | Production build of the web app |
| `npm run build:worker`, `npm run worker` | Background worker for production. It reads its jobs from MongoDB |
| `npm run db:indexes`, `npm run db:seed` | Create indexes, load training content |
| `npm run db:test-data` | Add invented plans, packs and costs to an empty local database |

## Where things are

| Folder | Contents |
|---|---|
| `app/(marketing)`, `app/(auth)` | Website and sign-in |
| `app/(portal)/candidate` | Candidate portal under `/candidate`. Write links to it with `candidatePath()` from `lib/site.ts` |
| `app/api` | REST API (`/api/v1`), Cashfree webhook, health check |
| `components` | Interface parts |
| `content` | Questions, roles, training, FAQ and legal text |
| `modules` | Business rules, one folder per area: controller, models, schema and longer rules |
| `middleware` | Request wrapper, CSRF, rate limit, captcha |
| `config` | Settings, database, logger |
| `utils` | Errors, IDs, codes and counters that end by themselves, file storage, email, PDF |
| `jobs` | Worker, queue and one file per job |
| `lib` | Helpers that are safe in the browser |
| `proxy.ts`, `lib/security-policy.ts` | Sign-in gate and content security policy |

Browser code may import only schemas, Server Actions and types from `modules`. A lint rule checks this.

## Rules to keep

- Resume suggestions may only use facts from the candidate's own resume. Every suggestion goes through `findInventedFacts`.
- The app decides the next interview question and calculates scores. The model only writes text.
- Credits change only through `modules/credit/credit-ledger.ts`, inside `withTransaction`. They are held before AI work starts, then used or returned.
- A payment counts only after Cashfree's signed webhook or a server-side status check, never because of the browser redirect.
- Query operators in server code go through `op()` from `config/database.ts`, because `sanitizeFilter` is on.
- Never log resume text, tokens or codes.

## Demo

`DEMO_MODE=1` runs the built app with the local stand-ins, so a client can look at it before the paid keys exist. It works on `*.vercel.app` and on the addresses in `DEMO_HOSTS`, never on a live address. A demo is public, so it needs its own three secrets: `JWT_ACCESS_SECRET`, `OTP_PEPPER` and `CSRF_SECRET`. Without them it does not start.

## Going live

The web app and the worker use the same `Dockerfile`. Production refuses to start unless every line marked `[prod]` in `.env.example` is set. In development nothing is checked at the start. Run `db:indexes` and `db:seed` before the first start.

The app's AWS user needs `s3:GetObject`, `s3:PutObject` and `s3:DeleteObject` on the files, and `s3:ListBucket` on the bucket. Without the last one an account can't be deleted. If the bucket keeps old versions, add a rule that removes them, because a deleted resume would otherwise stay there.

Before launch, replace the placeholders in `content/`: contact details, the grievance officer, and the draft legal text.
