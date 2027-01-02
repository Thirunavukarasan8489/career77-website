import { LegalPage } from "@/components/marketing/legal-page";
import { privacyPolicy } from "@/content/legal";
import { pageMeta } from "@/lib/page-meta";

export const metadata = pageMeta(
  "/privacy-policy",
  "Privacy policy",
  "What Career77 collects, why we use it, who can see it, and how to give or withdraw consent, download your data or delete your account under the DPDP Act.",
);

export default function PrivacyPage() {
  return <LegalPage doc={privacyPolicy} />;
}
