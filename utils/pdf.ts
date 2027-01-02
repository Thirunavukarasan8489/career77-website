import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";

const FONTS = path.join(process.cwd(), "assets", "fonts");

export class PdfTextError extends Error {
  constructor(public readonly publicMessage: string) {
    super("pdf_text");
    this.name = "PdfTextError";
  }
}

type Doc = InstanceType<typeof PDFDocument>;

/** Builds an A4 PDF with real, selectable text. */
export function renderPdf(title: string, texts: string[], draw: (doc: Doc) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, font: path.join(FONTS, "SourceSans3-Regular.ttf"), info: { Title: title, Creator: "Career77" } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    try {
      doc.registerFont("body", path.join(FONTS, "SourceSans3-Regular.ttf"));
      doc.registerFont("bold", path.join(FONTS, "SourceSans3-Bold.ttf"));
      doc.font("body");
      // A missing glyph would print as an empty box, so the export stops with a clear message instead.
      const font = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(cp: number): boolean } } })._font.font;
      for (const ch of new Set(texts.join(""))) {
        const cp = ch.codePointAt(0) ?? 0;
        if (cp > 32 && !font.hasGlyphForCodePoint(cp)) throw new PdfTextError("Your resume has characters the PDF export can't print yet. Use English letters and try again.");
      }
      draw(doc);
      doc.end();
    } catch (err) {
      reject(err instanceof Error ? err : new Error("pdf failed"));
    }
  });
}
