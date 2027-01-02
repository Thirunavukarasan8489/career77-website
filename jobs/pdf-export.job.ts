import "server-only";
import { ResumeVersion, type ResumeVersionDoc } from "@/modules/resume/resume-version.model";
import { resumePdf } from "@/modules/resume/resume-pdf";
import { PdfTextError } from "@/utils/pdf";
import { deleteObject, putObject } from "@/utils/storage";

export async function pdfExport({ versionId }: { versionId: string }): Promise<void> {
  const v = await ResumeVersion.findById(versionId).lean<ResumeVersionDoc & { __v?: number }>();
  if (!v || v.pdf?.status !== "processing" || !v.pdf.key) return;
  const { key } = v.pdf;
  await putObject(key, await resumePdf(v.content), "application/pdf");
  // Only if this is still the PDF that is wanted: an edit or a deleted account removes the name, and then the file goes too.
  const saved = await ResumeVersion.updateOne({ _id: v._id, "pdf.key": key }, { $set: { pdf: { status: "ready", key } } });
  if (!saved.matchedCount) await deleteObject(key);
}

export async function failPdf({ versionId }: { versionId: string }, err: unknown): Promise<void> {
  const failure = err instanceof PdfTextError ? err.publicMessage : "We couldn't make the PDF. Please try again.";
  await ResumeVersion.updateOne({ _id: versionId, "pdf.status": "processing" }, { $set: { "pdf.status": "failed", "pdf.failure": failure } });
}
