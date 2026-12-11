import type { PDFDocumentProxy } from "pdfjs-dist";
import { PDFJS_ASSETS } from "./pdfjs-assets";

let lib: Promise<typeof import("pdfjs-dist")> | null = null;

/** PDF.js, loaded the first time a page is drawn. Its worker runs off the main thread. */
function pdfjs() {
  lib ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return m;
  });
  return lib;
}

/** A short reason a PDF can't be drawn. */
export function renderError(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === "PasswordException") return "it's locked with a password";
  return "it doesn't open as a PDF";
}

const docs = new WeakMap<File, Promise<PDFDocumentProxy>>();

/** Open a PDF for drawing. Each file is opened once and shared by its thumbnails. */
export function openForRender(file: File): Promise<PDFDocumentProxy> {
  let p = docs.get(file);
  if (!p) {
    p = file.arrayBuffer().then(async (buf) => (await pdfjs()).getDocument({ data: new Uint8Array(buf), standardFontDataUrl: `${PDFJS_ASSETS}/standard_fonts/`, wasmUrl: `${PDFJS_ASSETS}/wasm/` }).promise);
    docs.set(file, p);
  }
  return p;
}

/** Largest side of a drawn page, so print sizes don't run out of memory. */
const MAX_SIDE = 6000;

/** Draw one page (counted from 1) onto a canvas at the given scale, where 1 = 72 dpi. */
export async function renderPage(doc: PDFDocumentProxy, n: number, scale: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const k = Math.min(scale, MAX_SIDE / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale: k });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  page.cleanup();
  return canvas;
}

/** A small picture of a page, as a blob URL. */
export async function thumbnail(file: File, n = 1, width = 220): Promise<string> {
  const doc = await openForRender(file);
  const page = await doc.getPage(n);
  const scale = width / page.getViewport({ scale: 1 }).width;
  const canvas = await renderPage(doc, n, scale);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
  return blob ? URL.createObjectURL(blob) : "";
}
