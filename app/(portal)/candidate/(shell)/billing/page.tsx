import type { Metadata } from "next";
import { BuyPlans, CancelRenewal } from "@/components/portal/billing";
import { PageHead } from "@/components/portal/page-head";
import { Card } from "@/components/ui/card";
import { formatLongDate, formatShortDate } from "@/lib/format";
import { requirePage } from "@/modules/auth/session";
import { getBalance, listLedger } from "@/modules/credit/credit.controller";
import { isPaymentReady } from "@/modules/payment/cashfree";
import { listPayments } from "@/modules/payment/payment.controller";
import { getPlans } from "@/modules/subscription/plans";
import { getSubscription } from "@/modules/subscription/subscription.controller";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage() {
  const { candidateId, candidate } = await requirePage();
  const [credits, sub, plans, ledger, payments] = await Promise.all([getBalance(candidateId), getSubscription(candidateId), getPlans(), listLedger(candidateId, 1, 15), listPayments(candidateId)]);
  return (
    <>
      <PageHead title="Billing">Prices include one month. Nothing renews by itself: you pay again when you choose to.</PageHead>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card tone="panel" as="section" className="rounded-hero p-7">
          <h2 className="text-[14px] font-semibold leading-6">AI credits</h2>
          <p className="display mt-1 text-[86px] leading-none">{credits}</p>
          <p className="mt-3 text-[15px] leading-6">{sub.plan.name} plan · {sub.plan.code === "free" ? "credits renew" : "runs until"} {formatLongDate(sub.renews)}</p>
          {sub.plan.code !== "free" && <CancelRenewal cancelled={sub.cancelAtPeriodEnd} />}
        </Card>
        <BuyPlans plans={plans.filter((p) => p.code !== "free")} current={sub.plan.code} needPhone={!candidate.phone} open={isPaymentReady()} />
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
          {ledger.rows.length === 0 ? <p className="text-text-var">Nothing here yet.</p> : (
            <ul>
              {ledger.rows.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 border-t border-outline py-3">
                  <div><p>{r.reason}</p><p className="text-[13px] text-text-var">{formatShortDate(r.at)}{r.status === "reserved" && " · held until it finishes"}{r.status === "reversed" && " · returned"}</p></div>
                  <p className={r.status === "reversed" ? "font-bold text-text-var line-through" : "font-bold"}>{r.amount > 0 ? "+" : "−"}{Math.abs(r.amount)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
