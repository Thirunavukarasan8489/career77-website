import type { Metadata } from "next";
import { PaymentStatus } from "@/components/portal/payment-status";
import { requirePage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Payment status" };

export default async function BillingReturnPage({ searchParams }: PageProps<"/billing/return">) {
  await requirePage();
  const { order } = await searchParams;
  return <PaymentStatus orderId={typeof order === "string" && /^[\w-]{4,64}$/.test(order) ? order : null} />;
}
