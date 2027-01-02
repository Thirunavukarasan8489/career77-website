"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/class-names";
import { formatCredits, formatRupees } from "@/lib/format";
import type { PublicPlan } from "@/modules/subscription/subscription.types";
import { candidatePath } from "@/lib/site";

const options = [
  { label: "Once a week", fit: "free" },
  { label: "2–3 times a week", fit: "plus" },
  { label: "Almost daily", fit: "pro" },
] as const;

export function PlanPicker({ plans }: { plans: PublicPlan[] }) {
  const [fit, setFit] = useState<string>("plus");
  return (
    <>
      <fieldset className="mx-auto mt-10 w-fit text-center">
        <legend className="mx-auto pb-3 text-[15px] font-semibold leading-6">How often will you practise?</legend>
        <div className="flex flex-wrap justify-center gap-1.5 rounded-[30px] bg-card p-1.5 shadow-card">
          {options.map((o) => (
            <label
              key={o.fit}
              className={cn(
                "flex min-h-12 cursor-pointer items-center rounded-chip px-[22px] text-[15px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
                fit === o.fit ? "bg-teal text-on-teal" : "text-text-var hover:text-primary",
              )}
            >
              <input type="radio" name="frequency" value={o.fit} checked={fit === o.fit} onChange={() => setFit(o.fit)} className="sr-only" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="wrap-site mt-16 grid gap-4 lg:grid-cols-3">
        {plans.map((p) => <PlanCard key={p.code} plan={p} best={p.code === fit} />)}
      </div>
    </>
  );
}

function PlanCard({ plan, best }: { plan: PublicPlan; best: boolean }) {
  const free = plan.pricePaise === 0;
  return (
    <article className={cn("flex flex-col rounded-hero px-8 py-9", best ? "bg-panel text-on-panel shadow-lift" : "bg-card text-text-soft shadow-card")}>
      <div className="flex min-h-[34px] items-center justify-between gap-2">
        <h2 className="title text-[26px] leading-7">{plan.name}</h2>
        {best && <span className="rounded-chip bg-paper px-3 py-2 text-[13px] font-bold leading-[18px] text-on-paper">Best fit for you</span>}
      </div>
      <p className="mt-3 font-heading text-[56px] font-extrabold leading-[1.1] tracking-[-0.035em]">
        {formatRupees(plan.pricePaise)}
        <span className="ml-1 text-[17px] font-semibold tracking-normal">{free ? "forever" : "/ month"}</span>
      </p>
      <p className="mt-4 text-[15px] font-semibold leading-6">{formatCredits(plan.monthlyCredits)} credits a month</p>
      <ul className={cn("mb-6 mt-4 grid gap-2.5 border-t pt-5 text-[15px] leading-6", best ? "border-panel-line" : "border-outline")}>
        {plan.features.map((f) => <li key={f}><span aria-hidden="true">✓ </span>{f}</li>)}
      </ul>
      <Link
        href={free ? "/login" : `/login?next=${encodeURIComponent(candidatePath(`/billing?plan=${plan.code}`))}`}
        className={buttonClass(best ? "paper" : "ink", "lg", "mt-auto min-h-[54px] text-[16px]")}
      >
        {free ? "Start free" : `Choose ${plan.name}`}
      </Link>
    </article>
  );
}
