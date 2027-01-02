import { LegalPage } from "@/components/marketing/legal-page";
import { terms } from "@/content/legal";
import { pageMeta } from "@/lib/page-meta";

export const metadata = pageMeta(
  "/terms",
  "Terms",
  "The rules for using Career77: what the service is, how your account, credits and payments work, and why scores are learning indicators and not guarantees.",
);

export default function TermsPage() {
  return <LegalPage doc={terms} />;
}
