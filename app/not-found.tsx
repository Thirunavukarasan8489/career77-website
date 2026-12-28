import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { MessagePage } from "@/components/ui/message-page";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return <MessagePage title="We can’t find that page." action={<><ButtonLink href="/" size="lg">Go to the home page</ButtonLink><ButtonLink href="/contact" size="lg" variant="outline">Contact us</ButtonLink></>}>The link may be old, or the address may have a typo.</MessagePage>;
}
