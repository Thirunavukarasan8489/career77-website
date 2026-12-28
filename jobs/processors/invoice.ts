import "server-only";
import { Payment, type PaymentDoc } from "@/db/models/payment";
import { User } from "@/db/models/user";
import { receiptPdf } from "@/server/payment/invoice";
import { putObject } from "@/server/storage/service";

export async function invoice({ orderId }: { orderId: string }): Promise<void> {
  const p = await Payment.findOne({ orderId, status: "paid" }).lean<PaymentDoc>();
  if (!p || p.invoiceKey) return;
  const user = await User.findById(p.userId).select("name").lean();
  const key = `invoices/${String(p.userId)}/${orderId}.pdf`;
  await putObject(key, await receiptPdf(p, user?.name ?? "Candidate"), "application/pdf");
  await Payment.updateOne({ orderId }, { $set: { invoiceKey: key } });
}
