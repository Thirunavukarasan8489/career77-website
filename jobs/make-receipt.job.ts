import "server-only";
import { Payment, type PaymentDoc } from "@/modules/payment/payment.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { drawReceiptPdf } from "@/modules/payment/receipt-pdf";
import { saveFile } from "@/utils/storage";

export async function makeReceipt({ orderId }: { orderId: string }): Promise<void> {
  const p = await Payment.findOne({ orderId, status: "paid" }).lean<PaymentDoc>();
  if (!p || p.invoiceKey) return;
  const candidate = await Candidate.findById(p.candidateId).select("name").lean();
  const key = `invoices/${String(p.candidateId)}/${orderId}.pdf`;
  await saveFile(key, await drawReceiptPdf(p, candidate?.name ?? "Candidate"), "application/pdf");
  await Payment.updateOne({ orderId }, { $set: { invoiceKey: key } });
}
