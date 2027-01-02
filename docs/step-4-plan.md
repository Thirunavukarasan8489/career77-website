# Step 4: payments

**State: waiting for approval.** This file is deleted when the step is done. What stays true goes into `website-guide.md`.

## Result

- A candidate can buy a plan for a month or a year, or a credit pack, with or without a coupon.
- Only Cashfree can make an order paid. Order, plan, credits, invoice and coupon then change together, once.
- Each payment has an invoice number and a PDF. Every open order ends by itself.

Nothing renews by itself. Refunds stay in the admin panel.

## Files and names

| Today | New |
|---|---|
| `payment/payment.model.ts`, collection `payments` | `payment/payment-order.model.ts`, `paymentOrders` |
| `payment/webhook-event.model.ts`, `webhookEvents` | `payment/payment-webhook-event.model.ts`, `paymentWebhookEvents` |
| `payment/payment.controller.ts`, does everything | Same file for creating and reading orders. New: `mark-order-paid.ts`, `close-open-orders.ts`, `payment-webhook.ts` |
| `payment/receipt-pdf.ts`, `jobs/make-receipt.job.ts` | `invoice/invoice-pdf.ts`, `jobs/make-invoice.job.ts` |
| No invoice | `invoice/invoice.model.ts`, `invoice/invoice.controller.ts` |
| No coupon | `coupon/coupon.model.ts`, `coupon-redemption.model.ts`, `coupon.controller.ts` |
| `credit-pack/credit-pack.model.ts` only | Also `credit-pack.controller.ts`: `listPacks`, `findPack` |
| No settings from the admin | `platform-setting/platform-setting.model.ts`, `getPaymentSettings`. Step 7 adds the other settings |
| No numbers | `number-sequence/number-sequence.model.ts`, `takeNextNumber`, as in the admin |

No new package is needed.

**Addresses**

| Address | What |
|---|---|
| `POST /api/v1/payments/price` | New. Shows price, discount and credits before paying |
| `POST /api/v1/payments/orders` | Takes `itemType`, `itemId`, `billingPeriod`, `couponCode`. The server works out the price again |
| `GET /api/v1/payments/orders/[id]` | State of an order. `[id]` is the order number |
| `GET /api/v1/payments/orders/[id]/invoice` | Replaces `/receipt` |
| `POST /api/webhooks/cashfree` | Stays |

## How it works

1. **Create the order.** One transaction takes the next number, saves the order as `pending` with a copy of name, price and credits, and holds the coupon. Then the server creates the order at Cashfree.
2. **Pay.** The browser opens Cashfree. Coming back proves nothing: the page asks our server.
3. **Paid.** A signed webhook, or Cashfree's answer to our server, with the right amount and currency. One transaction then changes:
   - the order: `paid`, `verified`, `paidAt`
   - the plan, or nothing for a pack
   - the credits, all with `paymentOrderId`
   - the invoice and its number
   - the coupon: `redeemed`
   - the candidate: `currentPlanKey`, and `hasPaymentIssue` off
   - the job that makes the PDF
4. **Not paid.** After `markFailedAfterMinutes` the worker asks Cashfree. Without a payment the order is `expired` or `failed`, and the coupon is free again.

| Purchase | Credits |
|---|---|
| Month | `grant_<orderId>_<YYYY-MM>`, until the plan ends |
| Year | The first month now. `nextCreditGrantAt` is one month later, and the admin worker gives the rest |
| Pack | `pack_<orderId>` and `bonus_<orderId>`, for `validityMonths` |
| Coupon with bonus credits | `coupon_<orderId>`, for as long as the purchase |

**Order number:** `C77-100001` and up. Outside production it gets a random end, because every new test database starts at 1 again and Cashfree refuses a number it knows.

## If something goes wrong

| Case | Answer |
|---|---|
| The same webhook twice, or webhook and check at once | The first one wins, the second finds `paid` and stops |
| A lost webhook | The worker asks Cashfree after 30 minutes. The return page asks at once |
| Money arrives after the order was closed | It still counts: the plan starts, and the coupon is used again |
| Wrong amount or currency | The order stays open and the event is saved as `failed`, so the admin panel shows it |
| A false signature | Saved as `rejected`, without its content and with a limit, so nobody can fill the database |
| The candidate goes back and tries again | The same open order is used again. Without this, their own coupon would be blocked for 30 minutes |
| Two people take the last coupon | The limit is in the update itself. One gets it, the other sees the normal price |
| Somebody guesses coupon codes | 10 tries in 10 minutes for each candidate. Every wrong code gets the same answer |
| The price changes while someone pays | The order keeps its own copy |
| Cashfree can't check one order | It moves to the end of the list, so it doesn't block the others |
| The account is deleted before the money arrives | The order becomes `paid`, without plan or credits. An error goes to the log, and the admin refunds it |

## Screens

- **Billing:** a switch for month and year, then plans, credit packs, payments with invoices.
- **Before paying:** a panel with item, price, coupon, discount, credits, end date and one button: "Pay ₹499". The phone number is asked here, because Cashfree needs one.
- **Return page:** checking, paid, failed, expired, still waiting.
- **Pricing page:** the same switch. Packs are shown when the admin panel has some.
- There is no picture for the panel, the packs and the switch. I build them from the existing parts and show them to you.

## Order of work

1. Models, settings and numbers
2. Price, packs and coupons
3. Create an order
4. Paid: the one transaction
5. Closing open orders
6. Invoice and PDF
7. Screens
8. Checks, pictures and the Cashfree sandbox

**Tests:** each row of the table above, yearly plans, limits of packs and coupons, rounding of discount and tax, another candidate's order and invoice, and that balance, ledger and batches agree after every purchase.

**Not in this step:** emails about payments (step 7, with the admin's texts), refunds (admin panel), ending plans and the later months of a year (admin worker, works after step 8).

## Please decide

| Question | My suggestion |
|---|---|
| The same plan is bought again before it ends | The new time starts when the current one ends. The credits come at once |
| Another plan is bought | It starts today. The old plan ends, and its credits stay until their own end date. No money back for the remaining days |
| No GSTIN yet | An invoice without tax and without the words "Tax invoice". GST is also not added to packs marked "tax not included", because without a GSTIN it may not be charged. This differs from the contract, so the contract needs one sentence |
| Cashfree sandbox | I need test keys in your `.env` for the last check: `CASHFREE_APP_ID` and `CASHFREE_SECRET`. Without them I test only with a stand-in |

**For the client or their accountant:** legal business name, GSTIN, SAC code, and whether an invoice must show the state of the buyer.
