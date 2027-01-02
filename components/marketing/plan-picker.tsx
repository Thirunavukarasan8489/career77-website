"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/class-names";
import { formatNumber, formatRupees } from "@/lib/format";
import { FREE_PLAN_KEY, type PublicPlan } from "@/modules/subscription/subscription.types";
import { candidatePath } from "@/lib/site";

const frequencies = ["Once a week", "2–3 times a week", "Almost daily"];
/** The plans are sorted from small to large. So who practises more gets a later one, however many there are. */
const findFit = (frequency: number, planCount: number) => Math.round((frequency * (planCount - 1)) / (frequencies.length - 1));
const columns: Record<number, string> = { 1: "mx-auto max-w-[520px]", 2: "mx-auto max-w-[960px] md:grid-cols-2", 4: "sm:grid-cols-2 xl:grid-cols-4" };

export function PlanPicker({ plans }: { plans: PublicPlan[] }) {
  const [frequency, setFrequency] = useState(1);
  const best = plans.length > 1 ? findFit(frequency, plans.length) : -1;
  return (
    <>
      {plans.length > 1 && <fieldset className="mx-auto mt-10 w-fit px-4 text-center">
        <legend className="mx-auto pb-3 text-[15px] font-semibold leading-6">How often will you practise?</legend>
        <div className="flex flex-wrap justify-center gap-1.5 rounded-[30px] bg-card p-1.5 shadow-card">
          {frequencies.map((label, i) => (
            <label
              key={label}
              className={cn(
                "flex min-h-12 cursor-pointer items-center rounded-chip px-[22px] text-[15px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
                frequency === i ? "bg-teal text-on-teal" : "text-text-var hover:text-primary",
              )}
            >
              <input type="radio" name="frequency" value={i} checked={frequency === i} onChange={() => setFrequency(i)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>}
      <div className="wrap-site mt-16">
        <div className={cn("grid gap-4", columns[plans.length] ?? "lg:grid-cols-3")}>{plans.map((p, i) => <PlanCard key={p.key} plan={p} best={i === best} />)}</div>
      </div>
    </>
  );
}

function PlanCard({ plan, best }: { plan: PublicPlan; best: boolean }) {
  const free = plan.key === FREE_PLAN_KEY;
  const { monthlyPriceInPaise: monthly, yearlyPriceInPaise: yearly, creditsPerMonth, creditsOnSignUp } = plan;
  const credits = free ? creditsOnSignUp : creditsPerMonth;
  return (
    <article className={cn("flex flex-col rounded-hero px-8 py-9", best ? "bg-panel text-on-panel shadow-lift" : "bg-card text-text-soft shadow-card")}>
      <div className="flex min-h-[34px] items-center justify-between gap-2">
        <h2 className="title text-[26px] leading-7">{plan.name}</h2>
        {best && <span className="rounded-chip bg-paper px-3 py-2 text-[13px] font-bold leading-[18px] text-on-paper">Best fit for you</span>}
      </div>
      {free || monthly ? (
        <p className="mt-3 font-heading text-[56px] font-extrabold leading-[1.1] tracking-[-0.035em]">
          {formatRupees(monthly ?? 0)}
          <span className="ml-1 inline-block text-[17px] font-semibold tracking-normal">{free ? "forever" : "/ month"}</span>
        </p>
      ) : (
        <p className="mt-3 font-heading text-[32px] font-extrabold leading-[62px] tracking-[-0.02em]">{yearly ? `${formatRupees(yearly)} a year` : "Price coming soon"}</p>
      )}
      {!free && !!monthly && !!yearly && <p className="text-[15px] leading-6">or {formatRupees(yearly)} a year</p>}
      {!!credits && <p className="mt-4 text-[15px] font-semibold leading-6">{formatNumber(credits)} credits {free ? "when you sign up" : "a month"}</p>}
      <ul className={cn("mb-6 mt-4 grid gap-2.5 border-t pt-5 text-[15px] leading-6", best ? "border-panel-line" : "border-outline")}>
        {plan.features.map((f) => <li key={f}><span aria-hidden="true">✓ </span>{f}</li>)}
      </ul>
      {(free || !!monthly || !!yearly) && <Link
        href={free ? "/login" : `/login?next=${encodeURIComponent(candidatePath("/billing"))}`}
        className={buttonClass(best ? "paper" : "ink", "lg", "mt-auto min-h-[54px] text-[16px]")}
      >
        {free ? "Start free" : `Choose ${plan.name}`}
      </Link>}
    </article>
  );
}
