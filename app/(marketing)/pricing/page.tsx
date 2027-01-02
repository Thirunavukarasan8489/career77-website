import { lead, pageTitle } from "@/components/marketing/page-text";
import { PlanPicker } from "@/components/marketing/plan-picker";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMeta } from "@/lib/page-meta";
import { SITE_URL } from "@/lib/site";
import { cn } from "@/lib/class-names";
import { formatCredits } from "@/lib/format";
import { getPublicPlans } from "@/modules/subscription/plans";

export const metadata = pageMeta(
  "/pricing",
  "Pricing",
  "Start free, then move to Plus or Pro when you practise more. Every plan includes monthly AI credits, and failed sessions return their credits automatically.",
);

const facts = ["UPI, cards and net banking via Cashfree", "Invoice for every payment", "Top-up packs anytime", "Change or cancel in settings"];

export default async function PricingPage() {
  const { plans, costs } = await getPublicPlans();
  const priced = plans.filter((p) => p.pricePaise);

  return (
    <>
      {priced.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Product",
            name: "Career77",
            description: "AI interview coach and resume guide",
            offers: priced.map((p) => ({ "@type": "Offer", name: p.name, price: ((p.pricePaise ?? 0) / 100).toFixed(2), priceCurrency: "INR", url: `${SITE_URL}/pricing` })),
          }}
        />
      )}
      <section className="wrap-site pt-[88px] text-center">
        <h1 className={cn(pageTitle, "mx-auto max-w-[960px]")}>Pay for practice. <span className="highlight">Not promises.</span></h1>
        <p className={cn(lead, "mx-auto mt-5 max-w-[560px]")}>Every plan comes with monthly AI credits. Failed sessions refund automatically.</p>
      </section>

      <PlanPicker plans={plans} />

      <section className="wrap-site mb-20 mt-20">
        <h2 className="display text-[clamp(34px,3.6vw,52px)] leading-none tracking-[-0.035em]">What credits get you</h2>
        <div className="mt-6 overflow-x-auto rounded-card bg-card" role="region" aria-label="Credits for each AI tool" tabIndex={0}>
          <table className="w-full min-w-[560px] table-fixed text-left text-[16px] leading-6">
            <thead>
              <tr className="text-text-var">
                <th scope="col" className="eyebrow w-[46%] px-6 py-5 font-bold">AI tool</th>
                <th scope="col" className="eyebrow w-[18%] px-6 py-5 font-bold">Credits</th>
                <th scope="col" className="eyebrow px-6 py-5 font-bold">Plans</th>
              </tr>
            </thead>
            <tbody>
              {costs.map((c) => (
                <tr key={c.key} className="border-t border-outline">
                  <th scope="row" className="px-6 py-[18px] font-semibold">{c.label}</th>
                  <td className="px-6 py-[18px] text-text-soft">{formatCredits(c.credits)}</td>
                  <td className="px-6 py-[18px] text-text-soft">{c.plans.join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-6 flex flex-wrap gap-2.5">
          {facts.map((f) => <li key={f} className="rounded-chip bg-card px-3.5 py-2.5 text-[14px] leading-5 text-text-soft shadow-card">{f}</li>)}
        </ul>
      </section>
    </>
  );
}
