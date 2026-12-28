import "server-only";
import { ResumeVersion, type ResumeVersionDoc } from "@/db/models/resumeVersion";
import { resumePdf } from "@/server/resume/pdf";
import { newId } from "@/server/shared/ids";
import { PdfTextError } from "@/server/shared/pdf";
import { putObject } from "@/server/storage/service";

export async function pdfExport({ versionId }: { versionId: string }): Promise<void> {
  const v = await ResumeVersion.findById(versionId).lean<ResumeVersionDoc & { __v?: number }>();
  if (!v || v.pdf?.status !== "processing") return;
  const key = `exports/${String(v.userId)}/${newId()}.pdf`;
  await putObject(key, await resumePdf(v.content), "application/pdf");
  // Only if nothing was edited meanwhile: an edit clears the pdf field, so the next export starts fresh.
  await ResumeVersion.updateOne({ _id: v._id, "pdf.status": "processing" }, { $set: { pdf: { status: "ready", key } } });
}

export async function failPdf({ versionId }: { versionId: string }, err: unknown): Promise<void> {
  const failure = err instanceof PdfTextError ? err.publicMessage : "We couldn't make the PDF. Please try again.";
  await ResumeVersion.updateOne({ _id: versionId, "pdf.status": "processing" }, { $set: { pdf: { status: "failed", failure } } });
}
