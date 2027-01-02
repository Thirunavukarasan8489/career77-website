import { AppBar } from "@/components/portal/app-bar";
import { BottomTabs } from "@/components/portal/bottom-tabs";
import { requirePage } from "@/modules/auth/session";
import { getCreditBalance } from "@/modules/credit/credit.controller";
import { countUnreadNotifications } from "@/modules/notification/notification.controller";

export const instant = false;

export default async function ShellLayout({ children }: LayoutProps<"/candidate">) {
  const { candidateId, candidate } = await requirePage();
  const [credits, unread] = await Promise.all([getCreditBalance(candidateId), countUnreadNotifications(candidateId)]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-chip bg-card px-5 py-3 font-bold focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <AppBar name={candidate.name} credits={credits.available} unread={unread} />
      <main id="main" className="wrap-portal pb-[calc(96px+env(safe-area-inset-bottom))] pt-2 xl:pb-16 xl:pt-6">{children}</main>
      <BottomTabs />
    </>
  );
}
