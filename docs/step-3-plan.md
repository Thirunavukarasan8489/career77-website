# Step 3: plans and credits

**State: waiting for approval.** This file is deleted when the step is done. What stays true goes into `website-guide.md`.

## Result

- Plans, packs and costs come from the admin's collections. This app only reads them.
- Each candidate has one balance, a list of changes and batches with an end date. The three always agree.
- Credits are held before AI work starts. Only the work that was done is paid.

## Files and names

The names are the same as in the admin panel.

| Today | New |
|---|---|
| `credit/credit-ledger.model.ts` | `credit/credit-ledger-entry.model.ts`, `credit-batch.model.ts`, `credit-balance.model.ts` |
| `credit/credit-ledger.ts` | Same file, new content: `giveCredits`, `reserveCredits`, `settleCredits`, `returnCredits` |
| `credit/credit.controller.ts`: `getBalance`, `listLedger` | Same file: `getCreditBalance`, `listCreditEntries` |
| `subscription/credit-cost.model.ts` | `credit/credit-cost.model.ts`, with `getCreditCost` in `credit/credit-costs.ts` |
| `subscription/plan.model.ts` | `subscription/subscription-plan.model.ts` and `credit-pack/credit-pack.model.ts` |
| `subscription/plans.ts` | `subscription/subscription-plan.controller.ts`: `listPlans`, `listPublicPlans`, `findPlan` |
| `components/portal/billing.tsx` | `components/portal/buy-plan.tsx` |
| `subscription/subscription.actions.ts`, `content/sample-credits.json` | Deleted |
| Functions `grant`, `reserve`, `settle`, `reverse`, `postCredit`, `sumBalance`, `lockCandidateLedger` | Replaced by the ones above |
| Functions `renewDue`, `reverseExpired`, `setCancel`, `assertVoicePlan` | Deleted |
| Function `activatePlan` | `startSubscription` |
| Function `getSubscription` | `getCurrentPlan` |
| Function `startFreePlan` | `giveSignUpCredits` in `credit/sign-up-credits.ts` |

## How it works

| Action | Key | What happens |
|---|---|---|
| Sign-up | `sign_up_<candidateId>` | `creditsOnSignUp` of the Free plan, once. No row in `subscriptions` |
| Resume review | `reserve_<resumeId>` | Price of `resume_analysis` is held |
| Resume for a role | `reserve_<resumeVersionId>` | Price of `resume_tailoring` is held |
| Text interview | `reserve_<interviewId>` | All planned rounds and the report are held. Shown as "up to … credits" |
| Work is done | `settle_<id>` | Pays what was used. For an interview: the answered rounds and the report |
| Work failed | `reverse_<id>` | Everything held comes back |

- The record, the held credits and the job are saved in **one transaction**. Then nothing stays "in progress" for ever, and a failed start can't leave an interview without credits.
- The check "enough credits?" is part of the change itself, so two requests at once can't spend the same credits.
- Settle and return can't both happen. Each one first looks for the other key.
- A cost that is a draft or missing closes the tool: "This tool isn't open yet."
- The transaction needs a MongoDB replica set, now also on your computer. `npm run dev:db` starts one.

**If it runs twice, late, or stops:**

| Case | Answer |
|---|---|
| The same request twice | `idempotencyKeys` returns the first interview |
| Two at once | One waits for the other. Only one passes if the credits are enough for one |
| The worker stops in the middle | The job is taken over after 3 minutes. After 4 tries the credits come back |
| An interview is paused for hours | The admin's job returns held credits after 6 hours. So each answer first checks that the credits are still held. If not, the interview is closed and can't be finished for free |
| The work ends after the credits were returned | Nothing is charged. It is written to the log |

## Free credits only once

Today one person gets free credits again with `name+1@gmail.com`, or by deleting the account and signing up again.

New collection `signUpCredits`, used only by this app: one row for each person, with a code made from the email. Dots and `+…` in Gmail addresses are ignored. The email can't be read from the code. The account still works, it only gets no second free credits.

The code stays after an account is deleted. So the privacy policy must mention it, and it is deleted after 12 months.

## Screens

- **Pricing:** any number of plans, monthly and yearly price. Without a price the card says so in words, never `[₹ price]`.
- **Billing:** free credits, credits on hold, and the next date on which credits end. The button "Stop after this month" goes away.
- **Interview start and resume:** the cost before the start, and what to do when it isn't enough.
- **Payments** work only when the Cashfree keys are set. Leave them empty, or use the sandbox, until step 4 is done. The old payment code gets only the changes it needs to keep working with the new plans and credits.

## Data for testing

`npm run db:test-data` fills an empty database with invented plans, packs and active costs. It runs only on this computer and refuses every name that starts with `career77_`.

## Tests

1. Balance, sum of the changes and sum of the batches are equal after every action.
2. Ten starts at once with credits for one: one starts.
3. Settle and return at the same moment: one counts.
4. An interview with 3 of 6 rounds pays 3 rounds and the report.
5. The oldest batch to end is used first.
6. A stop at each point in the middle: nothing is lost and nothing is charged twice.
7. Sign-up with `+1`, with dots, and again after a deletion: no second free credits.
8. An interview goes on after its credits were returned: it is closed.
9. Draft costs, no plans, five plans, a plan without a price.

Then all checks of `CLAUDE.md`, with pictures of pricing, billing and interview start.

## Not in this step

Orders, packs for sale, coupons and receipts (step 4). Ending plans, monthly credits of yearly plans and credits that are on hold for too long: the admin worker does these from step 8 on.

## To decide

| Question | Suggestion |
|---|---|
| Free gives 100 credits, and a full interview costs up to 270 in the admin's drafts. What should a new candidate be able to do? | Ask the client. Until then the test data gives enough for one interview |
| Keep the code of the email for 12 months after a deletion? | Yes. Without it, free credits can be taken again and again |
