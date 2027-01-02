import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHead } from "@/components/portal/page-head";
import { candidatePath } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };

export default function PortalNotFound() {
  return (
    <>
      <PageHead title="We can’t find that page.">The link may be old, or the address may have a typo.</PageHead>
      <ButtonLink href={candidatePath("/dashboard")} size="lg">Go to Home</ButtonLink>
    </>
  );
}
