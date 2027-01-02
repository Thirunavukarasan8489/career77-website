import "server-only";
import type { PaymentDoc } from "./payment.model";
import { formatLongDate, formatRupees } from "@/lib/format";
import { renderPdf } from "@/utils/pdf";

/**
 * A payment receipt. It is not a GST tax invoice: that needs the registered business name, address, GSTIN and
 * tax rate, which have not been supplied.
 */
export function drawReceiptPdf(p: PaymentDoc, buyer: string): Promise<Buffer> {
  const rows: [string, string][] = [
    ["Receipt number", p.orderId],
    ["Date", formatLongDate(p.paidAt ?? p.createdAt)],
    ["Paid by", buyer],
    ["For", p.kind === "plan" ? `${p.planName} plan, one month` : `${p.planName} credit top-up`],
    ["Credits", String(p.credits)],
    ["Payment reference", p.gatewayPaymentId || "-"],
    ["Amount paid", formatRupees(p.amountPaise)],
  ];
  return renderPdf(`Receipt ${p.orderId}`, rows.flat(), (doc) => {
    doc.font("bold").fontSize(22).text("Career77");
    doc.font("body").fontSize(14).text("Payment receipt").moveDown(1.5);
    for (const [k, v] of rows) {
      const y = doc.y;
      doc.font("body").fontSize(11).text(k, 48, y, { width: 160 });
      doc.font("bold").fontSize(11).text(v, 220, y, { width: 320 }).moveDown(0.6);
    }
  });
}
