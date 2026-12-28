import type { Metadata } from "next";
import { MessagePage } from "@/components/ui/message-page";

export const metadata: Metadata = { title: "Back soon", robots: { index: false, follow: false } };

export default function MaintenancePage() {
  return <MessagePage title="Back in a little while.">We’re making some changes. Your resumes, reports and credits are safe.</MessagePage>;
}
