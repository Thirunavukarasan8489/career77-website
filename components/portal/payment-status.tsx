"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api-client";
import { candidatePath } from "@/lib/site";

type State = "checking" | "paid" | "failed" | "slow" | "unknown";
const COPY: Record<State, [title: string, text: string]> = {
  checking: ["Checking your payment", "We’re waiting for the bank to confirm. Please keep this page open."],
  paid: ["Payment received", "Your credits are ready to use."],
  failed: ["The payment didn’t go through", "You can try again. If money left your account, the bank returns it."],
  slow: ["Still waiting for the bank", "This can take a few minutes. We’ll notify you as soon as it’s confirmed, so you can leave this page."],
  unknown: ["We couldn’t find that payment", "Open Billing to see your payments."],
};

/** Shows what the server has verified. Coming back from the payment page proves nothing by itself. */
export function PaymentStatus({ orderId }: { orderId: string | null }) {
  const [state, setState] = useState<State>(orderId ? "checking" : "unknown");
  useEffect(() => {
    if (!orderId) return;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const tick = async () => {
      try {
        const p = await api<{ status: string }>(`/payments/orders/${orderId}`);
        if (stop) return;
        if (p.status === "paid" || p.status === "failed") return setState(p.status);
      } catch (err) {
        if (stop) return;
        if (err instanceof ApiError && err.status === 404) return setState("unknown");
      }
      if (++n >= 12) setState("slow");
      if (n < 60) timer = setTimeout(tick, n < 12 ? 2500 : 10_000);
    };
    void tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [orderId]);
  const [title, text] = COPY[state];
  return (
    <div className="mx-auto max-w-[620px] py-16 text-center">
      <div role="status">
        {state === "checking" && <span aria-hidden="true" className="mx-auto mb-6 block size-12 animate-spin rounded-full border-4 border-muted border-t-primary" />}
        <h1 className="display text-[clamp(36px,4.2vw,60px)] leading-none">{title}</h1>
        <p className="mt-4 text-[17px] text-text-var">{text}</p>
      </div>
      <div className="mt-8 flex justify-center gap-2">
        {state === "paid" ? <ButtonLink href={candidatePath("/dashboard")} size="lg">Go to Home</ButtonLink> : <ButtonLink href={candidatePath("/billing")} size="lg" variant="outline">Open Billing</ButtonLink>}
      </div>
    </div>
  );
}
