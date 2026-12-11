import { openPdf, stamp } from "./open";

/** Join PDFs into one, in the order given. Each file's pages keep their size, rotation, text and links. */
export async function mergePdfs(files: Uint8Array[], onProgress?: (done: number) => void): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const src = await openPdf(files[i]);
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const p of pages) out.addPage(p);
    onProgress?.(i + 1);
  }
  stamp(out);
  return out.save();
}
