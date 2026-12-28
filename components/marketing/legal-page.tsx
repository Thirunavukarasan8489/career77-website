import type { LegalDoc } from "@/content/legal";

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <article className="wrap-site mb-24 pt-[88px]">
      <h1 className="display text-[clamp(44px,5.6vw,80px)] leading-[0.95]">{doc.title}</h1>
      <p className="mt-5 max-w-[64ch] text-[18px] leading-[29px] text-text-var">{doc.intro}</p>
      <p className="mt-2 text-[14px] text-text-var">Last updated {doc.updated}</p>
      <div className="mt-12 max-w-[72ch]">
        {doc.sections.map((s) => (
          <section key={s.heading} className="border-t border-outline py-7">
            <h2 className="title text-[26px] leading-8">{s.heading}</h2>
            {s.body.map((p) => <p key={p} className="mt-3 text-[17px] leading-[27px] text-text-soft">{p}</p>)}
          </section>
        ))}
      </div>
    </article>
  );
}
