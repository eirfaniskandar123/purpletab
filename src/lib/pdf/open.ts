import type { PDFDocument } from "pdf-lib";

/** Largest PDF the PDF tools take, per file. */
export const MAX_PDF_BYTES = 50 * 1024 * 1024;

export const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

/** A short reason a file can't be used, shown after its name. */
export class PdfOpenError extends Error {}

/** Open a PDF with pdf-lib, turning its errors into a plain reason. */
export async function openPdf(bytes: Uint8Array): Promise<PDFDocument> {
  const { PDFDocument, EncryptedPDFError } = await import("pdf-lib");
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    if (e instanceof EncryptedPDFError) throw new PdfOpenError("it's locked with a password. Unlock it first with Protect & unlock PDF");
    throw new PdfOpenError("it doesn't open as a PDF");
  }
}

/** Mark a PDF as made here, without touching its title or author. */
export function stamp(doc: PDFDocument) {
  doc.setProducer("PurpleTab");
  doc.setModificationDate(new Date());
}

/** "report.pdf" → "report". */
export const baseName = (name: string) => name.replace(/\.[^./\\]+$/, "") || "document";

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: "application/pdf" });
