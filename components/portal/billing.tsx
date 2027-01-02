"use client";

import { useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { api, errorText } from "@/lib/api-client";
import { cn } from "@/lib/class-names";
import { formatCredits, formatRupees } from "@/lib/format";
import { setCancelAction } from "@/modules/subscription/subscription.actions";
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

export function BuyPlans({ plans, current, needPhone, open }: { plans: PublicPlan[]; current: string; needPhone: boolean; open: boolean }) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const forSale = open && plans.some((p) => p.pricePaise && p.monthlyCredits !== null);

  async function buy(code: string) {
    const digits = phone.replace(/[\s()-]/g, "");
    if (needPhone && !/^(?:\+?91)?[6-9]\d{9}$/.test(digits)) return setError("Enter a 10-digit mobile number for the payment.");
    setBusy(code);
    setError("");
    try {
      const order = await api<{ paymentSessionId: string; mode: "sandbox" | "production" }>("/payments/orders", { method: "POST", body: { planCode: code, ...(needPhone ? { phone: digits } : {}) } });
      const cashfree = (await loadCashfree())({ mode: order.mode });
      await cashfree.checkout({ paymentSessionId: order.paymentSessionId, redirectTarget: "_self" });
    } catch (err) {
      setError(errorText(err));
    }
    setBusy("");
  }

  return (
    <Card as="section" className="rounded-hero p-7">
      <h2 className="title text-[23px]">Plans and top-ups</h2>
      {forSale && needPhone && <TextField id="phone" label="Mobile number for the payment" hint="Our payment partner, Cashfree, needs one. We only use it for this payment." type="tel" inputMode="tel" autoComplete="tel" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} wrapClass="mt-4 max-w-[420px]" />}
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {plans.map((p) => {
          const ready = open && !!p.pricePaise && p.monthlyCredits !== null;
          return (
            <li key={p.code} className={cn("flex flex-col rounded-card border-[1.5px] p-5", p.code === current ? "border-primary" : "border-outline")}>
              <h3 className="flex items-center justify-between text-[18px] font-bold">{p.name}{p.code === current && <span className="rounded-chip bg-teal px-3 py-1 text-[13px] text-on-teal">Your plan</span>}</h3>
              <p className="title mt-1 text-[28px]">{formatRupees(p.pricePaise)}<span className="font-sans text-[14px] font-normal tracking-normal text-text-var">{p.kind === "plan" ? " / month" : ""}</span></p>
              <p className="mt-1 text-[15px] text-text-var">{formatCredits(p.monthlyCredits)} credits</p>
              <ul className="mt-3 list-disc pl-5 text-[15px] leading-6 text-text-soft">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <div className="mt-auto pt-5"><Button disabled={!ready || !!busy} pending={busy === p.code} onClick={() => void buy(p.code)}>{busy === p.code ? "Opening payment…" : !ready ? "Not on sale yet" : p.code === current ? "Pay for another month" : `Get ${p.name}`}</Button></div>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">{error && <Notice kind="error" className="mt-4">{error}</Notice>}</div>
    </Card>
  );
}

export function CancelRenewal({ cancelled }: { cancelled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="mt-6">
      {cancelled && <p className="mb-3 text-[15px]">You’ve told us you won’t continue. You keep everything until that date.</p>}
      <Button variant="outline-light" pending={pending} onClick={() => start(async () => { await setCancelAction(!cancelled); })}>{cancelled ? "Keep my plan" : "Stop after this month"}</Button>
    </div>
  );
}
