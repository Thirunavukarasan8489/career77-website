# Website and candidate portal: guide

**1 January 2027 · based on commit `2230bf4`**

Start here. This guide says what is built, what has to change so that the admin panel works with it, and in which order. Work from top to bottom, one step at a time.

| Question | Where |
|---|---|
| What do I do next? | This guide, "The steps" |
| Which fields and values does a collection have? | `docs/shared-data-contract.md` in the repo `career77-admin`. Called "the contract" here |
| What should a screen look like? | `docs/desktop-view`, `docs/mobile-view` and `docs/career77-web-dev-spec.md` |
| How do I run it? | `README.md` |

If they disagree: the contract wins for data, this guide for addresses and order of work, and the spec for design.

## The product

Two repos, two apps, one MongoDB database. No Redis: jobs, codes and request limits are in MongoDB too. The candidate portal is part of this app and has no repo of its own.

| Part | Address | Repo |
|---|---|---|
| Website | `career77.in` | `career77-website`, this one |
| Candidate portal | `career77.in/candidate` | `career77-website`, this one |
| API and Cashfree webhook | `career77.in/api/v1`, `career77.in/api/webhooks/cashfree` | `career77-website`, this one |
| Admin panel | `admin.career77.in` | `career77-admin` |

Who does what:

| This app | Admin panel |
|---|---|
| Sign-up, sign-in, consent | Suspends and adds candidates |
| Takes payments, makes invoices | Sends refunds |
| Uses credits for AI work, gives credits after a payment | Adjusts credits, ends plans, lets credits expire, returns credits that were held too long |
| Calls Claude for candidates | Chooses the models, limits and prices |
| Sells plans and credit packs, accepts coupons | Creates them and sets the prices |
| Sends most emails to candidates | Writes the email texts |

**Until step 8, never connect this app and the admin panel to the same database.** Both use the names `users`, `subscriptions`, `creditCosts`, `resumes` and `auditLogs` for different things. Candidates and admins would end up in one list.

## What is already built

| Area | State | Still to change |
|---|---|---|
| Public pages, SEO, legal pages | Built | Contact details and prices come from the database |
| Sign-in with an email code, sessions, CSRF, rate limits | Built | Collection, suspended accounts, settings |
| Resume upload, review, suggestions, PDF | Built | Field names, credits |
| Text interview, report, skills, roadmap, training | Built | Field names, credits, roles from the database |
| Credits with reserve, settle and return | Built | Different collections and rules |
| Cashfree order, webhook, later check | Built | Collections, invoice, yearly plans, packs, coupons |
| Data download, account deletion | Built | The admin panel must see the request, and deletion has a waiting time |
| Support tickets | Missing | Only the public contact form exists |
| Email texts, maintenance, AI settings from the admin panel | Missing | Everything |
| Voice interview | Off | Stays off until the client approves the voice gateway |

Keep these parts as they are. They are right and the steps don't touch them: the `__Host-` cookies, the check for invented resume facts, the interview rules in `modules/interview/interview-rules.ts`, the webhook signature check, and `op()` for query operators.

## The steps

| # | Step | State |
|---|---|---|
| A | `CLAUDE.md`: rules and processes | Done |
| S | Security problems that can't wait | Done |
| B | Clean folders, no `server/` | Done |
| 1 | Move the portal to `/candidate` | Done |
| 2 | Candidates, sign-in and consent | Done |
| 3 | Plans and credits | Done |
| 4 | Payments | Open |
| 5 | Resumes, interviews, roles and skills | Open |
| 6 | AI settings and usage | Open |
| 7 | Settings, emails, support and privacy | Open |
| 8 | Connect both apps | Open |
| C | Final pass: speed, screens, SEO | Open |
| 9 | Launch | Open |

How to work, and the checks for each step, are in `CLAUDE.md`. In short, for each step:

1. Read the step here and its collections in the contract.
2. Change the model first, then the code in `modules/` and `jobs/`, then the pages.
3. Change the existing tests with it. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.
4. Try it on a phone width and a laptop width.
5. Stop for the review. After it, set the state in the table to "Done" and commit.

No real candidates exist yet, so the data doesn't need to be moved: start with an empty development database after a model change. If real candidates have signed up in the meantime, write a migration first.

### S. Security problems that can't wait

Found in the check of 1 January 2027. Each one gets a test that fails before the fix.

| # | Problem | Fix |
|---|---|---|
| 1 | `config/logger.ts` lost its error filter. A duplicate-email error writes the address into the log | Bring the filter back |
| 2 | An edited resume forgets its old PDF. The file stays in storage, also after the account is deleted | Delete the old file, and delete by folder with the account |
| 3 | The size limit of the API and the webhook trusts `content-length`. Without it, the whole body is read first | Stop reading at 100 KB |
| 4 | Many writes have no rate limit: profile, consent, roadmap, training, notifications, interview pause and end, suggestions | A default limit for every write |
| 5 | A resume file is opened in the worker without a time or memory limit | Open it in a separate thread with limits, and count the real unpacked size |
| 6 | Demo mode uses secrets that are written in the code | A demo needs its own secrets |
| 7 | Known problems in `vitest`, `mongodb-memory-server` and `bullmq` | Update one at a time, with all tests |
| 8 | Node 22 gets no security updates after April 2027 | Node 24 in `.nvmrc`, `Dockerfile`, CI and README |
| 9 | Scans run only when code changes | Also every week. Dependabot also watches Docker |
| 10 | A new S3 and email connection for every call, and a health check that asks the database each time | One connection, and keep the health answer for a few seconds |

Before the first fix, run all checks once and measure page speed, JavaScript size and load, as a baseline.

Fixed later, in the step that rewrites the area:

| Problem | Step |
|---|---|
| Someone who knows an email can block its sign-in. No daily limit for codes. 10 codes an hour for one internet address are too few for a college or a mobile network | 2 |
| Free credits with many addresses, such as `name+1@gmail.com` | 3, done |
| Sessions are renewed without an end date. Data download and account deletion ask for no new code | 2, 7 |
| After a failed start, the same request key can give an interview without credits | 3, done |
| The later payment check takes the oldest 100 open orders, so abandoned ones can push out a paid one | 4 |
| A payment with a wrong amount is only logged | 4 |
| If the server stops right after a save, before the job is saved, a receipt, resume or report stays "in progress" for ever. Save both in one transaction | 3, done for resumes and reports. 4 for receipts |
| Each interview answer loads the interview three times, and repeated requests can start several AI calls | 5 |
| Each training page loads all lessons | 5 |
| An upload address still works for 5 minutes after the account is deleted | 7 |
| Unfinished uploads stay in storage. Contact messages and activity logs are kept for ever | 5, 7 |
| No hourly or daily limit for AI cost | 6 |
| `TRUSTED_PROXY_HOPS` must fit the real server, or the limits by address don't work | 9 |
| The app's AWS user needs `s3:ListBucket`, or an account can't be deleted. A bucket that keeps old versions needs a rule that removes them | 9 |

**Done when** each problem in the first table has a test that passes.

### B. Clean folders, no `server/`

Move the backend code into the folders named in `CLAUDE.md`, with `git mv` and without changing what it does. Then delete `server/` and `db/`, and the old code that is commented out. Update imports, `scripts/build-worker.mjs`, `eslint.config.mjs`, `Dockerfile`, CI, README and the file names in this guide.

Server Actions become Route Handlers in the step that changes their area: candidate (2), plans (3), resume, roadmap and training (5), notifications and contact (7).

**Done when** `server/` and `db/` are gone and all checks give the same result as before.

### 1. Move the portal to `/candidate`

- Move the pages in `app/(portal)` into a folder `candidate`, for example `app/(portal)/candidate/(shell)/dashboard`. The address is then `/candidate/dashboard`.
- `/candidate` alone goes to `/candidate/dashboard`. `/login` and `/verify` stay where they are, because they are public pages.
- Put the prefix in one place, `candidatePath()` in `lib/site.ts`, and use it everywhere. Everything under `/candidate` is protected, so a new page is protected too.
- An unknown address in the portal shows a "not found" page with the portal's menu.

| Change | Where |
|---|---|
| Sign-in gate and redirect after sign-in | `proxy.ts`, `modules/auth/session.ts`, `modules/auth/auth.controller.ts`, `safeNext` in `lib/site.ts` |
| Menus and links | `components/portal`, `components/resume`, `components/interview`, `components/marketing/plan-picker.tsx` and the portal pages |
| `redirect` and `revalidatePath` | `*.actions.ts` files in `modules/` |
| Links in notifications and emails | `jobs/`, `modules/payment/payment.controller.ts` |
| Return address after a payment | `returnUrl` in `modules/payment/payment.controller.ts` |
| Start page of the installed app | `app/manifest.ts` |
| Hidden from search engines | `app/robots.ts` |
| Tests | `tests/e2e`, `tests/unit/rules.test.ts` |

**Don't change the API addresses.** `api("/interviews")` in the browser code and the list in `utils/openapi.ts` mean `/api/v1/interviews`, not a page.

**Done when** every portal page opens under `/candidate`, no link leads to an old address, and a signed-out visitor comes back to the right page after sign-in.

### 2. Candidates, sign-in and consent

| Now | Becomes |
|---|---|
| Collection `users`, model `User` | `candidates`, model `Candidate` |
| `userId` in every collection | `candidateId` |
| `deletedAt` | `status: deleted` |
| `targetRole` | `targetRoleId` and `targetRoleName`, see step 5 |
| `consents` with `kind`, `granted` | `candidateConsents` with `type`, `isGranted`, `policyVersion` |
| `auditLogs` | `candidateActivityLogs`. The name `auditLogs` belongs to the admin panel |

- `level`, `onboardedAt` and `tokenVersion` can stay on `candidates` as extra fields of this app.
- Fill the required fields: `isEmailVerified` is true after the code was right, `currentPlanKey` starts as `free`, and `searchWords` is built again whenever name, email or phone changes.
- `accountType` (`student` or `professional`) is missing in this app. Save `professional` at first, and ask for it in onboarding.
- Consent sources are `sign_up`, `settings` and `policy_change`. Consent given in onboarding counts as `sign_up`.
- Check `status` on every request, where the session is loaded. `suspended` sees a page with the support contact. A running interview may finish.
- An admin can add a candidate. When this person signs in for the first time, use that account, confirm the email and ask for consent. Don't give the sign-up credits again.
- Update `lastActiveAt`, at most once an hour.
- Sign-in works by email only. SMS sign-in was never switched on and is removed. SMS codes need a separate estimate.
- The account, its consents and its free credits are saved in one transaction.
- "AI processing" is off until the candidate turns it on, at sign-up, in onboarding or in Settings. Resume reviews and interviews need it.
- The page for a suspended account is `/candidate/on-hold`. It also shows when `status` is `deletion_requested`.

Limits for sign-in:

| What | Limit |
|---|---|
| Wrong codes | 5, then only this code ends. The email is never blocked |
| Wait between two codes | 60 seconds for one email from one internet address |
| Codes for one email | 10 a day from one address, 30 a day in total. A browser that was signed in with this email before has its own 10 |
| Codes for one internet address | 100 an hour |
| Session | Ends 30 days after sign-in, also when it is used every day |

**Done when** no code uses `users` or `auditLogs`, and a suspended candidate can't start anything new.

### 3. Plans and credits

The admin panel is the only place where plans and prices are made. This app only reads them.

| Now | Becomes |
|---|---|
| `plans` with `kind: plan` | `subscriptionPlans`. Show `status: active`, sorted by `sortOrder` |
| `plans` with `kind: topup` | `creditPacks` |
| `creditCosts.key` | `creditCosts.actionKey`. Use only `status: active` |
| `creditLedger`, balance counted from all rows | `creditLedgerEntries`, `creditBatches` and `creditBalances`, always changed together |
| A reservation row that changes its status | New rows: `reserve_<jobId>`, then `settle_<jobId>` or `reverse_<jobId>` |

- Write `modules/credit` again by the section "Credit rules" in the contract. `server/src/modules/credit/credit-ledger.ts` in `career77-admin` already does the same for giving, taking and returning credits. Use it as the model.
- `jobId` is the ID of the interview, resume or resume version. Create the ID first. Then reserve the credits and save the record in one transaction.
- Keep `idempotencyKeys`: it stops a double click from creating two interviews.

| Work | Cost |
|---|---|
| Resume review | `resume_analysis` |
| Resume for a role | `resume_tailoring`. Today it uses the price of a review |
| Text interview | `text_interview_round` for each round, plus `performance_report` |
| Skills and roadmap | Nothing. They are calculated without AI, so `skill_gap_roadmap` isn't used yet |

- For an interview, reserve the price of all planned rounds and the report. At the end, settle only the answered rounds and the report. Show it as "up to 270 credits", with the real number.
- **Free plan:** it gets `creditsOnSignUp` once, with the key `sign_up_<candidateId>`, and no `subscriptions` row. Today it gets new credits every month.
- **Remove** `renewDue` and `reverseExpired` from the maintenance job. The admin worker ends plans and returns held credits. If both apps did it, they would work against each other.
- **Remove** the sample prices, `plan.voice` and the button "Stop after this month". Nothing renews by itself, so there is nothing to stop.
- `npm run db:seed` adds only training modules. Plans and costs come from `npm run seed` in `career77-admin`.
- The pricing page reads the prices again every few minutes (`cacheLife("minutes")`). Done, and `/api/revalidate` is gone.

**As it is built**

- `modules/credit/credit-ledger.ts` is the only file that changes credits, always inside `withTransaction`. The record, its credits and its job are saved together with `addJob(..., { session })`.
- `createOnce` in `modules/credit/create-once.ts` makes one interview or resume version for each request key.
- `signUpCredits` is a collection of this app only. It holds a code of each email that had free credits, with `+...` and the dots of Gmail ignored. Deleting an account removes the link to it, and MongoDB removes the code 12 months later. **When the admin worker erases accounts (steps 7 and 8), call `forgetSignUpCredits` there too.**
- Until step 8 nothing ends plans or credits, because the admin worker does that.
- `npm run db:test-data` adds invented plans, packs and costs, only to an empty database on this computer.
- Only the month can be bought so far. Yearly plans and credit packs follow in step 4.

**Done when** for each candidate the balance, the sum of the ledger and the sum of the batches are equal, also after two requests at once.

### 4. Payments

The plan for this step is in `docs/step-4-plan.md`.

| Now | Becomes |
|---|---|
| `payments` | `paymentOrders` |
| `orderId`, such as `c77_…` | `orderNumber`, such as `C77-100245`, with the next number from `numberSequences`. It is also the `order_id` at Cashfree |
| Status `created` and `pending` | `pending` |
| Status `failed` for an expired order | `expired`. `failed` only when Cashfree reports a failed payment |
| `webhookEvents` | `paymentWebhookEvents` |
| Receipt PDF | A row in `invoices` with the tax amounts, and the PDF |
| One `subscriptions` row that is overwritten | A new row for each purchase. The old one ends with `endedAt` |

- **Paid** is set by a webhook with a valid signature, or by the answer when this server asks Cashfree. Never by the redirect of the browser. Compare amount and currency, as `markOrderPaid` does today.
- **One transaction** sets the order to `paid` with `verificationStatus: verified` and `paidAt`, saves the subscription, gives the credits, adds the invoice, updates `currentPlanKey` and marks the coupon as used. Only the PDF and the email come after it.
- Send the expiry time (`payments.orderExpiresInMinutes`) to Cashfree with the order. After `markFailedAfterMinutes`, ask Cashfree and close the order.
- **Yearly plans** are new: the candidate chooses monthly or yearly. Give the first month of credits and set `nextCreditGrantAt`. The admin worker gives the later months.
- **Credit packs and coupons** are new: follow "Credit packs" and "Coupons" in the contract. Check every rule on the server when the order is created.
- **Refunds** belong to the admin panel. Save a refund webhook as an event and change nothing else.
- Set `candidates.hasPaymentIssue` when a renewal or upgrade payment fails, and clear it after a good one.

**Done when** the same webhook sent twice gives the plan once, a lost webhook is repaired by the later check, and the prices of an old order don't change.

### 5. Resumes, interviews, roles and skills

**Resumes:** one `resumes` row for each uploaded file.

| Now | Becomes |
|---|---|
| `fileName`, `storageKey`, `contentType`, `size` | `title`, `fileKey`, `fileType`, `fileSizeInBytes` |
| `awaiting_upload`, `processing`, `ready`, `failed` | `uploaded`, `analysing`, `analysed`, `failed` |
| Text only in `resumeVersions` | Also in `resumeText`, for admins who may read it. Load it only when needed |
| Score only in `resumeVersions` | Also in `learningScore` |

Until the upload is finished, keep its file key, size and candidate in `temporaryValues`, and save the `resumes` row only then. An unfinished upload never appears in the admin panel. The file key always comes from the server, never from the browser. `resumeVersions` stays as a collection of this app.

**Interviews:** `interviews` becomes `mockInterviews`.

| Now | Becomes |
|---|---|
| `role` | `targetRoleName` |
| `live` | `running` |
| `processing`, while the report is written | `running`, with `endedAt` set |
| `complete` | `completed`, with `completedAt` |
| `cancelled` | `abandoned` |
| `rounds` | Stays, plus `plannedRoundCount` and `completedRoundCount` |
| `recording` | `isRecorded` |
| Score 0 to 10 in `reports` | Stays there, plus `learningScore` from 0 to 100 on the interview |

- The questions and answers (`turns`) stay on the interview as a field of this app. The admin panel never shows them.
- When an interview is completed, raise `candidates.completedInterviewCount` in the same transaction.
- Update `lastHeartbeatAt` with each answer.

**Roles and skills:** read `targetRoles` and `skills`, not `content/roles.json`. Offer only published roles with at least one active skill. The candidate chooses from the list, and the server checks the choice again. `content/roles.json` can stay for the public home page. Follow `general.isTargetRoleAskedAtSignUp`.

**Done when** the admin panel's page of a candidate would show the right resumes, interviews and scores from these fields.

### 6. AI settings and usage

| Task in this app | `taskKey` | `featureKey` |
|---|---|---|
| `resume_parse` | `resume_parsing` | `resume` |
| `resume_review` | `resume_suggestions` | `resume` |
| `interview_question` | `question_generation` | `text_interview` |
| `interview_report` | `performance_report` | `performance_report` |

- Before each request, read the model, token limit and time limit from `aiTaskRoutes` and `aiModels`. Keep them for 15 seconds. `AI_MODEL_FAST` and `AI_MODEL_ANALYSIS` are then no longer needed.
- A task that isn't `active` is closed for candidates: say so before credits are reserved. Interview questions can still come from `content/question-bank.json`.
- If the first model fails, try `fallbackModelKey` once.
- After every request, also a failed one, add a row to `aiUsageLogs`. It never holds a prompt or an answer.
- Enforce `ai.maxRequestsPerCandidatePerHour`.
- `ai.isInjectionCheckOn` turns on an extra check of uploaded resumes for hidden instructions. This check is new.

**Done when** a changed model works within 15 seconds without a new deployment, and each request has one usage row.

### 7. Settings, emails, support and privacy

**Settings:** one function reads `platformSettings` and keeps it for 15 seconds. Use it instead of fixed values.

| Setting | Replaces |
|---|---|
| `general.isSignUpOpen` | New. A sign-in with an unknown email must not create an account either, while it is off |
| `general.supportEmail`, `supportPhone`, `supportHours`, `privacy.grievanceOfficer…` | `content/contact.json` |
| `candidateSignIn.*` | Fixed values in `modules/auth/otp.ts` and `lib/cookies.ts`. Today: wait 60 seconds, session 30 days. Setting: 30 seconds, 7 days |
| `credits.lowBalanceAlertAt` | New. Warns the candidate |
| `voice.isVoiceInterviewOn` | `VOICE_PROVIDER`. While it is off, show no voice round |

**Maintenance:** show `app/maintenance/page.tsx` in the portal when maintenance mode is on or a planned window is running. Webhooks still work. Show a notice from 24 hours before a planned start. Running interviews may finish when `maintenance.canRunningInterviewsFinish` is on.

**Clean-up:** a daily job follows `privacy.transcriptMonths` and `privacy.unverifiedSignUpDays`. It skips accounts that an admin added.

**Emails:** read the text from `messageTemplates` and fill in the values. The table in the contract says which email this app sends and when. Only the contact form email keeps its text in the code.

**Support tickets:** a new page `/candidate/support` with the candidate's tickets, a new ticket and answers. No design exists yet. Never send rows with `isInternalNote: true` to the browser.

**Data download:** write each request to `dataExportRequests`, and prepare the ones that an admin added. Send the link only to the candidate.

**Account deletion:** today everything is deleted at once. New order:

1. The candidate confirms. One transaction adds a `dataDeletionRequests` row and sets `status: deletion_requested`. The candidate can cancel until `eraseAfter`, on the page `/candidate/on-hold`. Ask for a new code before a deletion and before a data download.
2. The admin worker erases name, contact details and texts after that time, and sets `candidates.status` to `deleted`.
3. A daily job of this app finds candidates with `status: deleted` that it hasn't cleaned yet, and then:
   - deletes their resume files, `resumes`, `resumeVersions`, `reports`, `roadmaps`, `notifications` and sessions
   - removes `turns` from their `mockInterviews`. The rows stay, because the admin reports count them
   - sets the request to `completed` if it is `processing`, and saves `contentErasedAt` on the candidate
   - removes `level` and the candidate's rows in `candidateActivityLogs`.

Look for the candidate's status, not for the status of the request. The admin worker already sets a request to `completed` when there was no resume, but interview answers can still be there.

**Done when** a changed setting or email text works without a deployment, and nothing personal is left after a deletion.

### 8. Connect both apps

1. Search for the old names. `users`, `plans`, `payments`, `webhookEvents`, `creditLedger`, `interviews`, `consents` and `auditLogs` must not be a collection of this app any more.
2. Set `autoIndex: false` also in development. `db:indexes` creates only the indexes of this app's own collections: `sessions`, `resumeVersions`, `reports`, `roadmaps`, `notifications`, `trainingModules`, `idempotencyKeys`, `contactMessages` and `candidateActivityLogs`.
3. Use a new, empty MongoDB replica set and put the same `MONGODB_URI` into both apps. Remove the check `ADMIN_DATABASE` in `config/database.ts`, which refuses the admin's database until now.
   Both apps keep their jobs in this database, each in its own collection: `portalJobs` here, `backgroundJobs` in the admin. Neither runs the jobs of the other.
4. Run `npm run seed` in `career77-admin`, then `npm run db:indexes` and `npm run db:seed` here.
5. In the admin panel, publish a plan, a role and the credit costs. Turn on the AI features.
6. Go through this list with both apps open:

| In the portal | In the admin panel |
|---|---|
| Sign up | The candidate appears, with sign-up credits |
| Review a resume, finish an interview | Resume, interview, score and used credits are right |
| Buy a plan in the Cashfree sandbox | Order, webhook event, invoice, plan and income are right |
| The plan is gone after the refund | Refund this order |
| The candidate is signed in, but can't start anything | Suspend the candidate |
| The answer appears, the internal note doesn't | Answer a ticket and add a note |
| The new text arrives | Change an email text |
| The account and its files are gone | Delete the candidate, after the waiting time |

**Done when** every row of this list works.

### C. Final pass

Run every check in `CLAUDE.md` on the whole app: speed, all screen sizes in light and dark, keyboard, SEO and security. Compare the speed with the baseline of step S.

Baseline of 1 January 2027, on a developer's computer with a slowed phone (1.6 Mbit/s, 4 times slower processor):

| Value | Measured | Target |
|---|---|---|
| Main content visible, six public pages | 0.7 to 1.5 s | 2.5 s |
| Layout shift | 0.001 or less | 0.05 |
| JavaScript, gzipped: home, pricing, features, FAQ | 147 to 149 KB | 120 KB |
| JavaScript, gzipped: contact, login | 181 to 182 KB | 120 KB |
| 20 visitors at once, home and pricing (p95) | 118 to 172 ms | |

Also fix: the portal's error page (`app/(portal)/candidate/(shell)/error.tsx`) puts a second `<main>` and a second logo inside the page.

**Done when** every target is met, or the user has accepted the ones that are not.

### 9. Launch

- `SITE_URL` and `NEXT_PUBLIC_SITE_URL` are `https://career77.in`. `www.career77.in` leads there.
- `LIVE_HOSTS` in `config/env.ts` still names the Vercel address. Enter `career77.in` and `www.career77.in`, without `https://`, so demo mode can never run there.
- A demo host needs its own three secrets and its own database with invented data, never the real one.
- The worker (`npm run worker`) needs a server that runs all the time. Vercel doesn't run it.
- Secrets are new and different from those of the admin panel.
- Never set `Domain=.career77.in` on a cookie. The admin panel is on the same domain and must not receive it.
- The database user of this app can't read or write the collections that only the admin panel uses. The contract lists them.
- Set the address of the Cashfree webhook to `https://career77.in/api/webhooks/cashfree`.
- Replace the sample contact details, the grievance officer and the draft legal texts.

## To decide with the client

Ask before the step that needs the answer.

| Question | Needed for | Suggestion |
|---|---|---|
| Prices, credits for each plan, and credit costs | Before launch | The admin panel has drafts |
| The privacy policy must say that a code of the email is kept for 12 months after an account is deleted, so that free credits are given only once | Before launch | A lawyer checks the sentence |
| A candidate pays for the same plan before it ends. When does the new month start? | Step 4 | After the current one, so no paid days are lost |
| Legal business name, GSTIN and SAC code | Step 4 | Without them only a receipt is possible, not a tax invoice |
| Do training lessons stay in the portal? The client removed them from the admin panel, so nobody can edit them there | Step 5 | Keep the built-in lessons, changed only in the code |
| A full interview costs up to 270 credits in the drafts, but Free gives 100. What should a new candidate be able to do? | Before launch | Change the amounts in the admin panel |
| An email "your plan ends soon"? The contract has no text for it | Step 7 | Yes, because nothing renews by itself |
| `general.isPhoneCheckedAtSignUp` is on by default, but SMS is off | Step 2 | Ignore it until SMS is approved |
| Staging server, alerts, visitor statistics with consent | Step 9 | Yes, before real candidates sign up |
| Support contact, grievance officer, legal review | Step 9 | |

## Rules that always apply

- Scores teach. Show the note that they don't predict hiring wherever a score appears.
- No job listings, applications or recruiter features.
- The AI never invents resume facts, and runs only with the candidate's consent.
- Consent for AI and for voice recording are separate. Recording is off by default.
- Money is whole paise, credits are whole numbers, and dates are saved in UTC and shown in India time.
- Resume text, answers, codes and tokens never go into logs.
- A change to a shared collection is first written in the contract and then built in both repos.

## Parts of the old spec that no longer apply

| In `career77-web-dev-spec.md` | Now |
|---|---|
| Section 4.3: the admin panel comes later and uses the models of this repo | It exists, with its own models. The contract is the shared description |
| Section 4.3: this repo owns schema changes | The contract does. The admin repo creates the indexes of shared collections |
| Section 4.3: admins edit templates, questions, training and website content | The client removed this. These texts stay in `content/` |
| Section 5: portal addresses such as `/dashboard` | `/candidate/dashboard` |
| Section 9.5: one credit ledger collection | Three collections, see step 3 |
| Redis and BullMQ for jobs, codes, limits and cached balances | MongoDB: `portalJobs` and `temporaryValues`. The admin panel works the same way |
