import Link from "next/link";
import { FaqList } from "@/components/marketing/faq-list";
import { JsonLd } from "@/components/seo/json-ld";
import faq from "@/content/faq.json";
import { pageMeta } from "@/lib/page-meta";

export const metadata = pageMeta(
  "/faq",
  "FAQ",
  "Straight answers about Career77: how the mock interviews work, what scores mean, how AI credits are used, and how your voice, resume and data are handled.",
);

export default function FaqPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <section className="wrap-site pt-[88px] text-center">
        <h1 className="display text-[clamp(48px,6.7vw,104px)] leading-[0.95]">Ask <span className="highlight">anything.</span></h1>
        <div className="mt-5">
          <FaqList items={faq} />
        </div>
      </section>
      <section className="wrap-site mb-24 mt-[72px]">
        <Link href="/contact" className="flex flex-wrap items-center justify-between gap-5 rounded-hero bg-panel px-10 py-9 text-on-panel hover:bg-panel-deep">
          <h2 className="display text-[clamp(26px,2.5vw,36px)] leading-[0.95] tracking-[-0.03em]">Still curious? Talk to a human.</h2>
          <span aria-hidden="true" className="text-[24px]">→</span>
        </Link>
      </section>
    </>
  );
}
