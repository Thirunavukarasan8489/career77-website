import Link from "next/link";
import { ContactForm } from "@/components/marketing/contact-form";
import { lead } from "@/components/marketing/page-text";
import contact from "@/content/contact.json";
import { pageMeta } from "@/lib/page-meta";
import { cn } from "@/lib/class-names";

export const metadata = pageMeta(
  "/contact",
  "Contact",
  "Stuck, found a bug, or want Career77 at your college? Send a message about your account, credits, interviews or privacy, and a real person will read it.",
);

const box = "rounded-card bg-card px-[22px] py-5 shadow-card";

export default function ContactPage() {
  return (
    <section className="wrap-site mb-24 grid items-start gap-12 pt-[88px] lg:grid-cols-[502px_1fr] lg:max-xl:grid-cols-[1fr_1.3fr]">
      <div>
        <h1 className="display text-[clamp(48px,6.4vw,96px)] leading-[0.92]">Say <span className="highlight">hi.</span></h1>
        <p className={cn(lead, "mt-4 max-w-[430px]")}>Stuck, found a bug, or want Career77 at your college? A real person reads every message.</p>
        <div className="mt-6 grid gap-2.5">
          <div className={box}>
            <p className="text-[13px] leading-6 text-text-var">Email</p>
            <a href={`mailto:${contact.supportEmail}`} className="block text-[18px] font-semibold leading-7 hover:underline">{contact.supportEmail}</a>
            <p className="text-[13px] leading-6 text-text-var">Replies within {contact.replyHours ?? "[N]"} working hours</p>
          </div>
          <div className={box}>
            <p className="text-[13px] leading-6 text-text-var">Privacy and data requests</p>
            <p className="text-[18px] font-semibold leading-7">Grievance officer: {contact.grievanceOfficer.name}</p>
            <a href={`mailto:${contact.grievanceOfficer.email}`} className="text-[13px] leading-6 text-text-var hover:underline">{contact.grievanceOfficer.email}</a>
          </div>
          <Link href="/faq" className="flex min-h-16 items-center justify-between rounded-card bg-ink px-[22px] font-bold text-on-ink hover:bg-ink-raised">
            Quick answers in the FAQ <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
      <div className="rounded-hero bg-card p-6 shadow-card lg:p-11">
        <h2 className="sr-only">Send us a message</h2>
        <ContactForm />
      </div>
    </section>
  );
}
