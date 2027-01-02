import "server-only";
import { Payment, type PaymentDoc } from "@/modules/payment/payment.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { receiptPdf } from "@/modules/payment/invoice-pdf";
import { putObject } from "@/utils/storage";

export async function invoice({ orderId }: { orderId: string }): Promise<void> {
  const p = await Payment.findOne({ orderId, status: "paid" }).lean<PaymentDoc>();
  if (!p || p.invoiceKey) return;
  const candidate = await Candidate.findById(p.candidateId).select("name").lean();
  const key = `invoices/${String(p.candidateId)}/${orderId}.pdf`;
  await putObject(key, await receiptPdf(p, candidate?.name ?? "Candidate"), "application/pdf");
  await Payment.updateOne({ orderId }, { $set: { invoiceKey: key } });
}
