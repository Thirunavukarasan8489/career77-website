import type { Metadata } from "next";
import { requirePage } from "@/modules/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Each page needs the session before anything is sent, and the script nonce needs a page rendered per request. */
export const instant = false;

export default async function PortalLayout({ children }: LayoutProps<"/candidate">) {
  await requirePage({ onboarded: false, allowOnHold: true });
  return children;
}
