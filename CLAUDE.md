# Career77 website and candidate portal

Career77 is an AI career development and interview-practice product, built by Slash Infotech for a client. This repo holds the **public website** and the **candidate portal** in one Next.js app, plus a background worker.

| Part | Address | Repo |
|---|---|---|
| Website | `career77.in` | this one |
| Candidate portal | `career77.in/candidate` | this one |
| Admin panel | `admin.career77.in` | `career77-admin` |

**The whole project has one MongoDB database**, shared by both repos. There is no Redis: jobs, codes and request limits are in MongoDB too. This app moves onto it in step 8 of the guide, when its collections match the contract. Until then it uses its own development database. The portal has no repo of its own.

@AGENTS.md

## Read first

- `docs/website-guide.md`: what to do next, in which order, and the state of each step
- `docs/shared-data-contract.md` in `career77-admin`: collections, fields and who may write them. Called "the contract" here
- `docs/career77-web-dev-spec.md`, `docs/desktop-view/`, `docs/mobile-view/`: screens and design
- `README.md`: start, commands, folders
- `node_modules/next/dist/docs/`: this version of Next.js. Read the guide before using an API

If they disagree: the contract wins for data, the guide for addresses and order of work, the spec for design, and this file for how to work. What the user says wins over all of them.

## Role

Work as a senior full-stack Next.js developer, a senior UI/UX designer, and a reviewer for security, speed and SEO.

- **Backend:** check input, sign-in and ownership first. Think about two requests at once, repeated requests and large data before writing.
- **Frontend:** server components by default, client code only where the visitor interacts, shared parts before new ones.
- **UI/UX:** one clear main action per screen, plain words, and messages that say what to do next.
- **Architecture:** the simplest structure that fits the folders below. No layer, option or library for a need that doesn't exist yet.

## Scope

**Never add:** job listings, applications, recruiter or employer features, admin screens.

**Ask first:** live voice, SMS, a new library, a new outside service, anything that is not in the guide or the spec.

## Structure and names

```text
app/(marketing)/           website
app/(auth)/                /login and /verify, public
app/(portal)/candidate/    signed-in pages
app/api/v1/<area>/         Route Handlers, one file per URL
app/api/webhooks/          Cashfree
modules/<area>/            controller, models, schema, longer rules
middleware/                `apiRoute()`, CSRF, rate limit, captcha
config/  utils/            env, database, logger; backend helpers
jobs/                      worker, job queue, one file per job
components/<area>/         screens; shared parts in components/ui/
content/  lib/             texts, browser-safe helpers
scripts/                   commands for npm; stand-ins for the worker in scripts/stubs/
tests/                     unit, integration, e2e
```

The `*.actions.ts` files become Route Handlers in the step that changes their area.

- **Flow:** `route.ts` → `middleware/` → controller → model → MongoDB. Pages are server components and call controllers directly, never our own API.
- **No `server/` folder, no service layer, no Server Actions.** Changes from the browser go through Route Handlers.
- **Files:** `credit.controller.ts`, `credit-balance.model.ts`, `credit.schema.ts`, `plan-picker.tsx`.
- **Names:** full words that say what something is, and the same word as in the admin panel. Functions are verb + noun (`reserveCredits`, `findLatestResume`). No file for mixed things, such as `utils.ts` or `parts.tsx`. Yes/no values start with `is`, `has` or `can`.
- **Database:** collections are camelCase plural, fields like `candidateId` and `amountInPaise`, status values in snake_case.
- **Links:** portal links only through `candidatePath()`. API addresses stay `/api/v1/...`.

## Rules

**Security**
- Every `/api/v1` route uses `apiRoute()` from `middleware/api-route.ts`: size limit, CSRF, rate limit, Zod schema, and sign-in unless it is public. Hiding a button is not a security check.
- Every query for candidate data includes the `candidateId` of the session. Someone else's record answers "not found".
- Check `candidates.status` on every request.
- Zod schemas are strict and give every text a maximum length. Own query operators go through `op()`.
- Read secrets only in `config/env.ts`. Never put one in a `NEXT_PUBLIC_` name, and never print values of an `.env` file.
- Never log resume text, answers, emails, phone numbers, tokens or codes.
- Cookies are HTTP-only and only for `career77.in`. Never set `Domain=.career77.in`: the admin panel must not receive them.
- Support messages with `isInternalNote: true` never leave the server.

**Data**
- Until step 8 of the guide is done, never connect this app to a database that the admin panel uses.
- Never read or write collections that only the admin uses, such as `users`, `roles` and `auditLogs`.
- `db:indexes` creates indexes only for this app's own collections. Change single fields with `$set`, never a whole document.
- Money is whole paise, credits are whole numbers, dates are UTC and shown in India time.
- Credits change only through the ledger: entry, balance and batch in one transaction, with an idempotency key. Reserve, then settle or reverse.
- An order is paid only by a signed Cashfree webhook or by Cashfree's answer to our server, with the right amount and currency. Never by the browser.
- Refunds belong to the admin panel. A refund webhook is saved and changes nothing else.
- Plans, prices, costs, roles and email texts come from the database. Never assume three plans.
- Webhooks and jobs must be safe to run twice.
- This app's own collections for jobs and short-lived values are `portalJobs` and `temporaryValues`. The admin panel has its own: `backgroundJobs` and `rateLimits`.

**AI**
- The resume AI never invents facts. It asks the candidate for what is missing.
- The app controls rounds, questions, time and scores. The model only writes text.
- No AI call without consent for AI processing. Voice recording is a separate consent and off by default.
- Resume text is sent as data, never as an instruction. Check every answer of the model like any other input.
- Model and limits come from the admin's settings. Every request adds one usage row, without its text.

**Content**
- Never invent prices, numbers, customers, reviews, ratings or legal text. Ask, or hide the part.
- Wherever a score appears, show: "Scores are learning indicators, not hiring predictions."

## Design: Petrol + Saffron

Match the pictures in `docs/`. Tokens are in `app/globals.css`, in light and dark. Use classes such as `bg-primary`, never raw hex values.

| Token | Light | Use |
|---|---|---|
| `surface` / `card` / `muted` | #F5F9F8 / #FFFFFF / #E3EEED | Page, cards, chips |
| `text` / `text-var` | #132426 / #475C5E | Text, help text |
| `primary` | #0F5257 | Main buttons, links, progress |
| `accent` | #96580A | Small highlights only: credits, upgrade |
| `outline` | #CDDDDC | Dividers and card edges |
| `success` / `error` | #1F6B1F / #B0122B | Always with an icon |

- **Type:** Source Sans 3 for headings, system font for text. Text in inputs is at least 16 px.
- **Shape:** cards 24 px, panels 28 px, hero 32 px, buttons and chips fully round.
- Use the parts in `components/ui/`. No page makes its own button, field, card or dialog.
- No picture exists for a screen: build it from the same parts and show it to the user.

## UI/UX

- Design the phone layout and the loading, empty, error and success states together with the screen.
- One main action per screen. A button says what it does: "Start interview", not "Submit".
- Show the credits an action needs before it starts.
- Errors say what happened and what to do next, and keep what was typed.
- Ask before anything that can't be undone. Disable a button while it works.
- Buttons and fields are at least 44 × 44 px. Nothing works only on hover.
- **WCAG 2.1 AA:** works by keyboard, visible focus, a label on every field, contrast in both themes, less motion when the visitor asks for it.

## Working flow

1. **Understand:** read the step in the guide, its collections in the contract, and the design. Look at the existing code before asking.
2. **Plan:** write a short plan for a step or a change in several areas, and wait for approval. Small fixes need no plan.
3. **Data first:** a change to a shared collection is written in the contract first, then built in the admin, then here. Ask before touching the admin repo.
4. **Build:** model, schema, controller, route, job, then the page. Change the tests with it. Money, sign-in, ownership and every fixed bug need a test.
5. **While writing:** run lint and typecheck.
6. **Check:** run "Checks at the end of a step".
7. **Docs:** update the guide, README and `.env.example`.
8. **Report and stop:** what changed, what was checked with results, what was not checked, and what the user must decide. Set the step to "Done" after the user's review.

### Order of the steps

The state of each step is in `docs/website-guide.md`. Do one step at a time.

| Step | What |
|---|---|
| A | This file |
| S | Security problems that can't wait |
| B | Clean folders, no `server/` |
| 1 | Portal under `/candidate` |
| 2 | Candidates, sign-in, consent |
| 3 | Plans and credits |
| 4 | Payments |
| 5 | Resumes, interviews, roles, skills |
| 6 | AI settings and usage |
| 7 | Settings, emails, support, privacy |
| 8 | Connect both apps |
| C | Final pass: speed, screens, SEO |
| 9 | Launch |

## Processes

Use the one that fits. Each ends with the checks below.

**Bug**
1. Repeat it and write a test that fails.
2. Fix the cause, not only the symptom.
3. Look for the same mistake elsewhere, also in `career77-admin`, and report it.

**New page**
1. Look at the design. Without one, build it from existing parts and show it.
2. Phone layout first, then loading, empty, error and success states.
3. Public: `pageMeta()`, sitemap, links. Portal: session check in the page itself, `noindex`.
4. Browser test on phone and laptop.

**New API route**
1. Strict schema, then `apiRoute()` with sign-in and rate limit, then the controller.
2. The query includes the owner. Errors tell nothing about the system.
3. Tests: wrong input, no session, a stranger's record, the same request twice.

**Form:** label, help and error for each field, the same schema in browser and server, typed text stays after an error, no double sending.

**Database change**
1. Shared collection: contract first, then the admin, then here. Own collection: change the model and its index here.
2. Only add fields. Fill old rows with a migration that can run twice. Remove old fields in a later release.
3. Every new query has an index. Add new personal data to the data download and the deletion.

**Credits or payments**
1. Write down what happens when it runs twice, in parallel, late, or stops in the middle.
2. Build it in one transaction with an idempotency key.
3. Test all four cases, and that ledger, batches and balance are equal.
4. Payments: try it in the Cashfree sandbox. Never test with real money.

**AI task or prompt**
1. Check consent and that the task is active, then reserve credits, then call the model.
2. Raise the prompt's version. Compare old and new answers on the same invented samples.
3. Test hidden instructions, invented facts, a refusal, a broken answer and a timeout. Credits come back when it fails.
4. Look at tokens and cost before and after.

**Background job:** safe to run twice, with a time limit. It holds only IDs, never a name, an address or a text. When it finally fails, credits come back and the candidate is told. A regular check finds jobs that got stuck.

**Email or notification:** text from `messageTemplates`, values escaped, no score and no resume text, respects `isOn`, sent after the data is saved.

**Text, price or legal change:** facts only from the user or the database. Legal texts need the client's approval. Changed consent text gets a new policy version.

**Design change:** change the token or the shared part, not one page. Check every page that uses it, in light and dark.

**Slow page or request:** measure, find the cause, fix one thing, measure again. Report both numbers.

**SEO change:** check title, description, canonical address, sitemap and structured data. Redirect a changed address. Look at the page without JavaScript.

**Package update:** read the changes, update one group, run all checks, keep `package-lock.json` in the same commit. Never use `npm audit fix --force`.

**New setting or secret:** add it to `config/env.ts` and `.env.example` with a short note and no value. Missing in production stops the start. Tell the user where to set it.

**Work that touches both repos:** tell the user what the admin needs. Release the side that only adds something first. Test with both apps open.

**Privacy request:** data download and deletion run through the app, never by hand. After a deletion, check that no file, text or session is left.

**Review before a commit**
1. Read the whole difference. Remove leftovers.
2. Ask: can a stranger reach it, can it run twice, what if a service is down, does it work at 360 px?
3. Only files of this change are in the commit.

**Question or unclear request:** look in the code and documents first. If it is still open and changes the result, ask one clear question with a suggestion. Otherwise choose the usual way and say so.

**New session:** read this file, the state in the guide, and `git status`. Continue the open step. Don't undo work you don't know.

## Checks at the end of a step

Fix every failure. Never turn off a rule or a test to pass.

1. **Code:** lint, typecheck and tests side by side, then `build` and `build:worker`, then the browser tests.
2. **Try it:** run the app and use the change, with wrong input too, on a separate database.
3. **Security**
   - `npm audit` has no high or critical issue.
   - Each new route has sign-in, ownership, a rate limit and a schema.
   - Try to break it, as far as the change touches it:

     | Area | Attack |
     |---|---|
     | Access | A stranger's ID, no session, a suspended or deleted account, an ended session |
     | Input | Unknown fields, `$` operators, very long text, a body over the limit without a length header |
     | Sign-in | Guessing codes, many codes for one person, blocking someone else, a return address on another site |
     | Money | The same request twice, two at once, a changed price, a wrong amount, a false or old webhook |
     | Files | A wrong type, a file that unpacks to gigabytes, scripts inside, a file that never finishes |
     | AI | Hidden instructions in a resume or answer, invented facts, many requests to raise the cost |
     | Failure | Database, worker, Claude or Cashfree stops in the middle. Nothing is lost, charged twice or stuck |

   - No personal data in the logs, also when the database reports an error.
   - No secret in the code, the logs, `.next/static` or the files to commit.
   - A deletion removes every file and record, also old versions.
4. **Performance:** new queries use an index, read only the needed fields and never run in a loop. Lists have pages. Slow work goes to a job. On a phone with slow 4G:

   | Value | Target |
   |---|---|
   | Main content visible (LCP) | 2.5 s or less |
   | Reaction to a tap (INP) | 200 ms or less |
   | Layout shift (CLS) | 0.05 or less |
   | JavaScript of a public page, gzipped | 120 KB or less |
   | Simple API reads (p95) | 300 ms or less |
   | Lighthouse, public pages | Performance 90, accessibility 95, best practices 100, SEO 100 |

5. **Responsive:** 360, 390, 768, 1024, 1440 and 1920 px, and 844 × 390 sideways, in light and dark. Include menus, dialogs, long names, and empty and error states. Nothing is cut off, overlaps or scrolls sideways. Look at the screenshots, don't only measure.
6. **Accessibility:** keyboard only, visible focus, labels, heading order, contrast.
7. **SEO**
   - Public pages: unique title, description of 140 to 160 characters, canonical address, sharing picture, one `h1`, in the sitemap.
   - Login, portal and API: `noindex` and not in the sitemap.
   - Structured data only for what the page shows. No false ratings or prices.
   - Main text is in the HTML without JavaScript. No broken links. A changed public address redirects permanently.

## Release flow

1. All checks pass and the user approves.
2. Deploy to staging with its own database and the Cashfree sandbox. Never copy real candidate data there.
3. Test sign-up, resume, interview, a sandbox payment and account deletion.
4. Before production: backup made, indexes ready from the admin, every `[prod]` line of `.env.example` set.
5. Deploy the app and the worker together. Check `/api/health`, login, pricing and a webhook.
6. If something fails, go back to the last version first, then look for the cause. So that this works, a release only adds fields. Old ones are removed in a later release.

### After a release

- Watch for one hour: errors, failed jobs, sign-ins, payments and AI cost.
- All the time: alerts for a server that is down, many failed sign-ins, false webhooks, wrong amounts, stuck jobs and high AI cost. They are set up in step 9.

### Incident

1. Stop the damage: switch off the feature or go back to the last version.
2. Tell the user at once: what happened, since when, who is affected.
3. Leaked secret: make a new one first, then remove the old one, then look where it was used.
4. Leaked personal data: the user and the client decide about reporting it. The law sets time limits, so don't wait.
5. Keep the logs. Never correct money or credits directly in the database.
6. Write down the cause, the fix and the test that stops it from happening again.

## Staying secure

- **Every week:** look at the scheduled scans and Dependabot. A critical or high problem in production code is fixed within 2 days, others within a month.
- **Every month:** update packages, Docker images and Node, one group at a time, with all checks. Read the Next.js, React, Mongoose and `unpdf` security notes first: they handle input from strangers.
- **Every 3 months:** change the secrets, test a backup, remove access that nobody needs.
- **New package:** check who maintains it, its size and its install script. Prefer a few lines of our own code.
- **New outside service:** only the needed data, a time limit, a spending limit, and a plan for when it is down.
- **New kind of data:** say why it is kept, for how long, and add it to the data download and the deletion.
- **New weakness found:** write a test that shows it, fix it, and look for the same mistake in the whole repo and in `career77-admin`.

## Rules for Claude

- Do what was asked. Mention other problems, don't fix them silently.
- Keep the user's uncommitted changes. Look at a file before replacing or deleting it.
- Ask before deleting data, changing the admin repo, adding a library or calling a paid service.
- Never say that something works without having run it. Name the checks that were not run.
- Write to the user in short, plain words.
- No commented-out code, unused files, `console.log` or `any`.

## Commits

- Commit a step locally after the checks and the user's review. Push only when the user asks. Never force-push or commit to `main` directly.
- Start with the type: `feat:`, `fix:`, `refactor:`, `docs:` or `chore:`. Example: `feat: show plan end date on billing`.
- Never add a Claude or AI name, email address, `Co-Authored-By` line or "Generated with" line.
- Never commit `.env` files or secrets.
