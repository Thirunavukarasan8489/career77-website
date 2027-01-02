"use client";

import { useState } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { api, errorText } from "@/lib/api-client";
import { cn } from "@/lib/class-names";
import { formatNumber, formatRupees } from "@/lib/format";
import type { PublicPlan } from "@/modules/subscription/subscription.types";

type Checkout = { checkout(o: { paymentSessionId: string; redirectTarget: "_self" }): Promise<unknown> };
type Factory = (o: { mode: "sandbox" | "production" }) => Checkout;

let sdk: Promise<Factory> | null = null;
function loadCashfree(): Promise<Factory> {
  return (sdk ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    s.onload = () => resolve((window as unknown as { Cashfree: Factory }).Cashfree);
    s.onerror = () => {
      sdk = null;
      reject(new Error("sdk"));
    };
    document.head.append(s);
  }));
}

export function BuyPlan({ plans, current, needPhone, open }: { plans: PublicPlan[]; current: string; needPhone: boolean; open: boolean }) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const forSale = open && plans.some((p) => p.monthlyPriceInPaise);

  async function buy(planKey: string) {
    const digits = phone.replace(/[\s()-]/g, "");
    if (needPhone && !/^(?:\+?91)?[6-9]\d{9}$/.test(digits)) return setError("Enter a 10-digit mobile number for the payment.");
    setBusy(planKey);
    setError("");
    try {
      const order = await api<{ paymentSessionId: string; mode: "sandbox" | "production" }>("/payments/orders", { method: "POST", body: { planKey, ...(needPhone ? { phone: digits } : {}) } });
      const cashfree = (await loadCashfree())({ mode: order.mode });
      await cashfree.checkout({ paymentSessionId: order.paymentSessionId, redirectTarget: "_self" });
    } catch (err) {
      setError(errorText(err));
    }
    setBusy("");
  }

  return (
    <Card as="section" className="rounded-hero p-7">
      <h2 className="title text-[23px]">Plans</h2>
      {plans.length === 0 && <p className="mt-3 text-text-var">No paid plans are on sale yet. Please check back soon.</p>}
      {forSale && needPhone && <TextField id="phone" label="Mobile number for the payment" hint="Our payment partner, Cashfree, needs one. We only use it for this payment." type="tel" inputMode="tel" autoComplete="tel" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} wrapClass="mt-4 max-w-[420px]" />}
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {plans.map((p) => {
          const ready = open && !!p.monthlyPriceInPaise;
          const isCurrent = p.key === current;
          return (
            <li key={p.key} className={cn("flex flex-col rounded-card border-[1.5px] p-5", isCurrent ? "border-primary" : "border-outline")}>
              <h3 className="flex items-center justify-between gap-3 text-[18px] font-bold">{p.name}{isCurrent && <span className="whitespace-nowrap rounded-chip bg-teal px-3 py-1 text-[13px] text-on-teal">Your plan</span>}</h3>
              <p className="title mt-1 text-[28px]">{p.monthlyPriceInPaise ? <>{formatRupees(p.monthlyPriceInPaise)}<span className="font-sans text-[14px] font-normal tracking-normal text-text-var"> / month</span></> : "Price coming soon"}</p>
              {!!p.creditsPerMonth && <p className="mt-1 text-[15px] text-text-var">{formatNumber(p.creditsPerMonth)} credits a month</p>}
              <ul className="mt-3 list-disc pl-5 text-[15px] leading-6 text-text-soft">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <div className="mt-auto pt-5"><Button disabled={!ready || !!busy} pending={busy === p.key} onClick={() => void buy(p.key)}>{busy === p.key ? "Opening payment…" : !ready ? "Not on sale yet" : isCurrent ? "Pay for another month" : `Get ${p.name}`}</Button></div>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">{error && <Notice kind="error" className="mt-4">{error}</Notice>}</div>
    </Card>
  );
}
