import type { Metadata } from "next";
import { PaymentStatus } from "@/components/portal/payment-status";
import { requirePage } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Payment status" };

export default async function BillingReturnPage({ searchParams }: PageProps<"/candidate/billing/return">) {
  await requirePage();
  const { order } = await searchParams;
  return <PaymentStatus orderId={typeof order === "string" && /^[\w-]{4,64}$/.test(order) ? order : null} />;
}
