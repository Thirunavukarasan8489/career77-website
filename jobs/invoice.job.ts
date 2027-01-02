import "server-only";
import { Payment, type PaymentDoc } from "@/modules/payment/payment.model";
import { User } from "@/modules/candidate/user.model";
import { receiptPdf } from "@/modules/payment/invoice-pdf";
import { putObject } from "@/utils/storage";

export async function invoice({ orderId }: { orderId: string }): Promise<void> {
  const p = await Payment.findOne({ orderId, status: "paid" }).lean<PaymentDoc>();
  if (!p || p.invoiceKey) return;
  const user = await User.findById(p.userId).select("name").lean();
  const key = `invoices/${String(p.userId)}/${orderId}.pdf`;
  await putObject(key, await receiptPdf(p, user?.name ?? "Candidate"), "application/pdf");
  await Payment.updateOne({ orderId }, { $set: { invoiceKey: key } });
}
