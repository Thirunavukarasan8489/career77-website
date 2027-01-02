import type { Metadata } from "next";
import { BuyPlan } from "@/components/portal/buy-plan";
import { PageHead } from "@/components/portal/page-head";
import { Card } from "@/components/ui/card";
import { formatLongDate, formatNumber, formatShortDate } from "@/lib/format";
import { requirePage } from "@/modules/auth/session";
import { findNextEndingCredits, getCreditBalance, listCreditEntries } from "@/modules/credit/credit.controller";
import { isPaymentReady } from "@/modules/payment/cashfree";
import { listPayments } from "@/modules/payment/payment.controller";
import { listPlans } from "@/modules/subscription/subscription-plan.controller";
import { getCurrentPlan } from "@/modules/subscription/subscription.controller";
import { FREE_PLAN_KEY } from "@/modules/subscription/subscription.types";

export const metadata: Metadata = { title: "Billing" };

/** Shown behind the date in the history. */
const ENTRY_NOTE = { granted: "Added", reserved: "On hold", settled: "Used", reversed: "Not finished, nothing charged", adjusted: "Corrected by our team", expired: "Ended" } as const;
const formatChange = (credits: number) => (credits === 0 ? "0" : `${credits > 0 ? "+" : "−"}${formatNumber(Math.abs(credits))}`);

export default async function BillingPage() {
  const { candidateId, candidate } = await requirePage();
  const [credits, ending, plan, plans, entries, payments] = await Promise.all([
    getCreditBalance(candidateId), findNextEndingCredits(candidateId), getCurrentPlan(candidateId), listPlans(), listCreditEntries(candidateId), listPayments(candidateId),
  ]);
  return (
    <>
      <PageHead title="Billing">Prices include one month. Nothing renews by itself: you pay again when you choose to.</PageHead>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card tone="panel" as="section" className="rounded-hero p-7">
          <h2 className="text-[14px] font-semibold leading-6">AI credits you can use</h2>
          <p className="display mt-1 break-words text-[clamp(56px,7vw,86px)] leading-none">{formatNumber(credits.available)}</p>
          <ul className="mt-4 grid gap-1 text-[15px] leading-6">
            {credits.held > 0 && <li>{formatNumber(credits.held)} more on hold for work that is running</li>}
            {ending && <li>{formatNumber(ending.credits)} end on {formatLongDate(ending.at)}</li>}
            <li>{plan.name} plan{plan.endsAt && `, until ${formatLongDate(plan.endsAt)}`}</li>
          </ul>
        </Card>
        <BuyPlan plans={plans.filter((p) => p.key !== FREE_PLAN_KEY)} current={plan.key} needPhone={!candidate.phone} open={isPaymentReady()} />
        <Card as="section" className="rounded-hero p-7">
          <h2 className="title mb-3 text-[23px]">Payments</h2>
          {payments.length === 0 ? <p className="text-text-var">No payments yet.</p> : (
            <ul>
              {payments.map((p) => (
                <li key={p.orderId} className="flex items-center justify-between gap-4 border-t border-outline py-3">
                  <div><p className="font-semibold">{p.planName} · {p.amount}</p><p className="text-[13px] text-text-var">{formatShortDate(p.at)} · {p.status === "paid" ? "Paid" : p.status === "failed" ? "Not completed" : "Waiting for the bank"}</p></div>
                  {p.invoice && <a href={`/api/v1/payments/orders/${p.orderId}/receipt`} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Receipt</a>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card as="section" className="rounded-hero p-7">
          <h2 className="title mb-3 text-[23px]">Credit history</h2>
          {entries.length === 0 ? <p className="text-text-var">Nothing here yet.</p> : (
            <ul>
              {entries.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-4 border-t border-outline py-3">
                  <div><p>{entry.description}</p><p className="text-[13px] text-text-var">{formatShortDate(entry.at)} · {ENTRY_NOTE[entry.type]}</p></div>
                  <p className="font-bold">{formatChange(entry.credits)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
