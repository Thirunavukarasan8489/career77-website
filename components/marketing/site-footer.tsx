import Link from "next/link";

const columns = [
  { title: "Product", links: [["How it works", "/how-it-works"], ["Features", "/features"], ["Pricing", "/pricing"]] },
  { title: "Company", links: [["About", "/about"], ["Contact", "/contact"], ["FAQ", "/faq"]] },
  { title: "Legal", links: [["Privacy", "/privacy-policy"], ["Terms", "/terms"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="px-4 pb-4 sm:pb-10">
      <div className="mx-auto max-w-[1280px] overflow-hidden rounded-[40px] bg-card px-10 pt-12 shadow-card">
        <div className="grid gap-x-12 gap-y-8 sm:grid-cols-[344px_1fr_1fr_1fr] sm:max-lg:grid-cols-3">
          <p className="max-w-[360px] text-[16px] leading-6 text-text-var sm:max-lg:col-span-3">
            An AI career coach for interview practice, resume feedback and skill growth. Built in India.
          </p>
          {columns.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="eyebrow mt-0.5 text-[12.5px] text-primary">{c.title}</h2>
              <ul className="mt-1">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="inline-flex min-h-[34px] items-center text-[15px] text-text-soft hover:text-primary hover:underline max-sm:min-w-32">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-8 flex flex-col gap-2 border-t border-outline pt-5 text-[13px] leading-6 text-text-var sm:flex-row sm:justify-between">
          <p>© 2026 Career77</p>
          <p>Practice, feedback and progress — never a promise of a job.</p>
        </div>
        <p aria-hidden="true" className="-mb-[0.26em] sm:-mb-[0.12em] mt-6 select-none font-heading text-[clamp(80px,16vw,232px)] font-extrabold leading-none tracking-[-0.05em] text-muted sm:mt-8">
          Career77
        </p>
      </div>
    </footer>
  );
}
