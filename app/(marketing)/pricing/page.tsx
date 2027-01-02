import { lead, pageTitle } from "@/components/marketing/page-text";
import { PlanPicker } from "@/components/marketing/plan-picker";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMeta } from "@/lib/page-meta";
import { SITE_URL } from "@/lib/site";
import { cn } from "@/lib/class-names";
import { listPublicPlans } from "@/modules/subscription/subscription-plan.controller";

export const metadata = pageMeta(
  "/pricing",
  "Pricing",
  "Start free with AI credits for your first practice, then choose a monthly plan when you practise more. If a session fails, its credits come back by themselves.",
);

const facts = ["UPI, cards and net banking via Cashfree", "Invoice for every payment", "No automatic renewal"];

export default async function PricingPage() {
  const { plans, costs } = await listPublicPlans();
  const offers = plans.flatMap((p) => (p.monthlyPriceInPaise ? [{ name: p.name, price: (p.monthlyPriceInPaise / 100).toFixed(2) }] : []));

  return (
    <>
      {offers.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Product",
            name: "Career77",
            description: "AI interview coach and resume guide",
            offers: offers.map((offer) => ({ "@type": "Offer", ...offer, priceCurrency: "INR", url: `${SITE_URL}/pricing` })),
          }}
        />
      )}
      <section className="wrap-site pt-[88px] text-center">
        <h1 className={cn(pageTitle, "mx-auto max-w-[960px]")}>Pay for practice. <span className="highlight">Not promises.</span></h1>
        <p className={cn(lead, "mx-auto mt-5 max-w-[560px]")}>Start with free AI credits. If a session fails, its credits come back by themselves.</p>
      </section>

      <PlanPicker plans={plans} />

      <section className="wrap-site mb-20 mt-20">
        {costs.length > 0 && (
          <>
            <h2 className="display text-[clamp(34px,3.6vw,52px)] leading-none tracking-[-0.035em]">What credits get you</h2>
            <div className="mt-6 overflow-hidden rounded-card bg-card">
              <table className="w-full text-left text-[16px] leading-6">
                <thead>
                  <tr className="text-text-var">
                    <th scope="col" className="eyebrow px-6 py-5 font-bold">AI tool</th>
                    <th scope="col" className="eyebrow px-6 py-5 text-right font-bold sm:w-[30%]">Credits</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map((c) => (
                    <tr key={c.tool} className="border-t border-outline">
                      <th scope="row" className="px-6 py-[18px] font-semibold">{c.tool}</th>
                      <td className="px-6 py-[18px] text-right text-text-soft">{c.credits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[15px] leading-6 text-text-var">For an interview you pay only for the rounds you answer, and for the report.</p>
          </>
        )}
        <ul className="mt-6 flex flex-wrap gap-2.5">
          {facts.map((f) => <li key={f} className="rounded-chip bg-card px-3.5 py-2.5 text-[14px] leading-5 text-text-soft shadow-card">{f}</li>)}
        </ul>
      </section>
    </>
  );
}
