/**
 * Journal figure in the browser: opens the pictures, draws the figure for the screen, and writes the file.
 * TIFF and PNG are drawn and written a strip at a time, so a full page at 1000 dpi works too.
 */
import type { PDFPageProxy } from "pdfjs-dist";
import { decode } from "@/lib/image/decode";
import { jpgWithDpi } from "@/lib/image/dpi";
import { type OnProgress, packRows, rgbOf, type Strips, writePng, writeTiff } from "@/lib/image/strips";
import { openForRender, renderError, renderPage } from "@/lib/pdf/render";
import { type FileType, type Layout, letterOf, type LetterStyle, pixelsAt, realDpi, type Shape } from "./figure";

export interface Picture extends Shape {
  id: number;
  height: number | null;
  /** For the screen: enough for a look up close. */
  view: CanvasImageSource;
  thumb: string;
  full: { kind: "pixels"; source: ImageBitmap | HTMLCanvasElement } | { kind: "svg"; source: HTMLImageElement } | { kind: "pdf"; page: PDFPageProxy; file: File; plain: boolean };
  /** Something to tell about it, such as only the first page being used. */
  note?: string;
}

const VIEW = 1800;
/** What a browser draws in one go without trouble. */
const MOST_PIXELS = 200e6;
let ids = 0;

const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const smooth = (c: HTMLCanvasElement, often = false) => {
  const x = c.getContext("2d", { alpha: false, willReadFrequently: often })!;
  x.imageSmoothingQuality = "high";
  return x;
};
function shrink(source: CanvasImageSource, w: number, h: number, most: number): HTMLCanvasElement {
  const k = Math.min(1, most / w);
  const c = canvasOf(w * k, h * k);
  const x = smooth(c);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(source, 0, 0, c.width, c.height);
  return c;
}
const thumbOf = (source: CanvasImageSource, w: number, h: number) => shrink(source, w, h, 160).toDataURL("image/jpeg", 0.85);

export function fromPixels(name: string, source: ImageBitmap | HTMLCanvasElement): Picture {
  const { width: w, height: h } = source;
  return { id: ++ids, name, ratio: w / h, pixels: w, height: h, view: w > VIEW * 1.5 ? shrink(source, w, h, VIEW) : source, thumb: thumbOf(source, w, h), full: { kind: "pixels", source } };
}

/** Opens one picture. The type has been checked before. */
export async function openPicture(file: File): Promise<Picture> {
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    let doc;
    try {
      doc = await openForRender(file);
    } catch (e) {
      throw new Error(`${file.name} can’t be opened: ${renderError(e)}.`);
    }
    const page = await doc.getPage(1);
    const v = page.getViewport({ scale: 1 });
    const [x0, y0, x1, y1] = page.view;
    // A page that isn't turned or trimmed goes into a PDF as it is.
    const plain = !page.rotate && !x0 && !y0 && Math.abs(x1 - v.width) < 0.5 && Math.abs(y1 - v.height) < 0.5;
    const view = await renderPage(doc, 1, (VIEW * 1.5) / v.width);
    return { id: ++ids, name: file.name, ratio: v.width / v.height, pixels: null, height: null, view, thumb: thumbOf(view, view.width, view.height), full: { kind: "pdf", page, file, plain }, note: doc.numPages > 1 ? `${file.name} has ${doc.numPages} pages. Only the first one is used.` : undefined };
  }
  const d = await decode(file);
  if (d.vector) {
    const source = d.source as HTMLImageElement;
    return { id: ++ids, name: file.name, ratio: d.width / d.height, pixels: null, height: null, view: source, thumb: thumbOf(source, 160, (160 * d.height) / d.width), full: { kind: "svg", source } };
  }
  return fromPixels(file.name, d.source as ImageBitmap);
}
export function closePicture(p: Picture) {
  if (p.full.kind === "pixels" && p.full.source instanceof ImageBitmap && p.view !== p.full.source) p.full.source.close();
}

export interface FigureLook {
  letters: LetterStyle;
  /** Size of the letters, in points. */
  points: number;
}

/** The letters go in the top left corner of each picture, on white so they stay readable. */
function drawLetters(x: CanvasRenderingContext2D, l: Layout, k: number, look: FigureLook, dy = 0) {
  if (look.letters === "none" || l.boxes.length < 2) return;
  const f = (look.points * 25.4 * k) / 72;
  x.font = `bold ${f}px Arial, Helvetica, "Liberation Sans", sans-serif`;
  x.textBaseline = "alphabetic";
  x.textAlign = "left";
  l.boxes.forEach((b, i) => {
    const t = letterOf(look.letters, i);
    const w = x.measureText(t).width;
    x.fillStyle = "#fff";
    x.fillRect(b.x * k, b.y * k - dy, w + f * 0.45, f * 1.15);
    x.fillStyle = "#000";
    x.fillText(t, b.x * k + f * 0.22, b.y * k + f * 0.92 - dy);
  });
}

/** The figure for the screen: the part from (x0, y0) in millimetres, at `k` pixels a millimetre. */
export function paintFigure(x: CanvasRenderingContext2D, pics: Picture[], l: Layout, look: FigureLook, k: number, from: [number, number] = [0, 0]) {
  const { width, height } = x.canvas;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, width, height);
  x.setTransform(1, 0, 0, 1, -from[0] * k, -from[1] * k);
  x.imageSmoothingQuality = "high";
  pics.forEach((p, i) => {
    const b = l.boxes[i];
    if (!b || (b.x + b.w - from[0]) * k < 0 || (b.x - from[0]) * k > width || (b.y + b.h - from[1]) * k < 0 || (b.y - from[1]) * k > height) return;
    x.drawImage(from[0] || from[1] ? closest(p) : p.view, b.x * k, b.y * k, b.w * k, b.h * k);
  });
  drawLetters(x, l, k, look);
  x.setTransform(1, 0, 0, 1, 0, 0);
}
const closest = (p: Picture): CanvasImageSource => (p.full.kind === "pdf" ? p.view : p.full.source);

/** The figure as rows of pixels at a sharpness, drawn from the full pictures. */
function strips(pics: Picture[], l: Layout, look: FigureLook, dpi: number, stop?: AbortSignal): Strips {
  const w = pixelsAt(l.w, dpi);
  const h = pixelsAt(l.h, dpi);
  const k = w / l.w;
  let c: HTMLCanvasElement | null = null;
  return {
    w,
    h,
    read: async (y, rows) => {
      // Lets the page draw its progress, and stops when asked to.
      await new Promise((ok) => setTimeout(ok));
      stop?.throwIfAborted();
      if (c?.height !== rows) c = canvasOf(w, rows);
      const x = smooth(c, true);
      x.fillStyle = "#fff";
      x.fillRect(0, 0, w, rows);
      for (const [i, p] of pics.entries()) {
        const b = l.boxes[i];
        const [bx, by, bw, bh] = [b.x * k, b.y * k - y, b.w * k, b.h * k];
        if (by >= rows || by + bh <= 0) continue;
        await drawFull(x, p, bx, by, bw, bh, rows);
      }
      drawLetters(x, l, k, look, y);
      return rgbOf(x.getImageData(0, 0, w, rows).data);
    },
  };
}

async function drawFull(x: CanvasRenderingContext2D, p: Picture, bx: number, by: number, bw: number, bh: number, rows: number) {
  if (p.full.kind !== "pdf") return x.drawImage(p.full.source, bx, by, bw, bh);
  // Only the part of the page that's in this strip is drawn, at its real size.
  const { page } = p.full;
  const top = Math.max(0, Math.floor(-by));
  const part = canvasOf(bw, Math.min(Math.ceil(bh), rows - Math.floor(by)) - top);
  const viewport = page.getViewport({ scale: bw / page.getViewport({ scale: 1 }).width, offsetY: -top });
  await page.render({ canvas: part, viewport, background: "#ffffff" }).promise;
  x.drawImage(part, Math.round(bx), Math.round(by + top));
}

const TOO_BIG = "This figure is too large for a JPG in this browser. Save a TIFF or a PNG instead.";
async function makeJpg(s: Strips, dpi: number, onProgress: OnProgress): Promise<Blob> {
  if (s.w * s.h > MOST_PIXELS || Math.max(s.w, s.h) > 16000) throw new Error(TOO_BIG);
  const c = canvasOf(s.w, s.h);
  const x = c.getContext("2d", { alpha: false });
  if (!x) throw new Error(TOO_BIG);
  const step = 512;
  for (let y = 0; y < s.h; y += step) {
    const rows = Math.min(step, s.h - y);
    const rgb = await s.read(y, rows);
    const d = x.createImageData(s.w, rows);
    for (let i = 0, o = 0; i < rgb.length; i += 3) {
      d.data[o++] = rgb[i];
      d.data[o++] = rgb[i + 1];
      d.data[o++] = rgb[i + 2];
      d.data[o++] = 255;
    }
    x.putImageData(d, 0, y);
    onProgress((y + rows) / s.h);
  }
  // A canvas over the browser's limit takes what's drawn and stays empty.
  const last = x.getImageData(s.w - 1, s.h - 1, 1, 1).data;
  const want = (await s.read(s.h - 1, 1)).slice(-3);
  if (want.some((v, i) => Math.abs(v - last[i]) > 2)) throw new Error(TOO_BIG);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.95));
  if (!blob) throw new Error(TOO_BIG);
  return jpgWithDpi(blob, dpi);
}

/** Each picture on its own in the PDF: PDFs stay drawings, and the rest keep their own pixels, up to the sharpness asked for. */
async function makePdf(pics: Picture[], l: Layout, look: FigureLook, dpi: number, onProgress: OnProgress, stop?: AbortSignal): Promise<Blob> {
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  const pt = 72 / 25.4;
  const page = doc.addPage([l.w * pt, l.h * pt]);
  const place = async (s: Strips, x: number, y: number, w: number, h: number, name: string, tell: OnProgress) => {
    const parts = await packRows(s, tell);
    const data = new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer());
    const image = doc.context.stream(data, { Type: "XObject", Subtype: "Image", Width: s.w, Height: s.h, ColorSpace: "DeviceRGB", BitsPerComponent: 8, Filter: "FlateDecode", DecodeParms: { Predictor: 15, Colors: 3, BitsPerComponent: 8, Columns: s.w } });
    const key = page.node.newXObject(name, doc.context.register(image));
    page.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(w * pt, 0, 0, h * pt, x * pt, (l.h - y - h) * pt), lib.drawObject(key), lib.popGraphicsState());
  };
  for (const [i, p] of pics.entries()) {
    const b = l.boxes[i];
    const tell: OnProgress = (v) => onProgress((i + v) / pics.length);
    if (p.full.kind === "pdf" && p.full.plain) {
      try {
        const [e] = await doc.embedPdf(await p.full.file.arrayBuffer(), [0]);
        page.drawPage(e, { x: b.x * pt, y: (l.h - b.y - b.h) * pt, width: b.w * pt, height: b.h * pt });
        tell(1);
        continue;
      } catch {
        // Some PDFs can't be put inside another one. Those are drawn as a picture.
      }
    }
    const own = p.pixels == null ? dpi : Math.min(dpi, realDpi(p.pixels, b.w));
    await place(strips([p], { boxes: [{ x: 0, y: 0, w: b.w, h: b.h }], w: b.w, h: b.h }, { ...look, letters: "none" }, own, stop), b.x, b.y, b.w, b.h, "Pic", tell);
  }
  if (look.letters !== "none" && pics.length > 1) {
    const x = canvasOf(1, 1).getContext("2d")!;
    for (const [i, b] of l.boxes.entries()) {
      // A small, very sharp picture of each letter, so it looks the same as on the screen and needs no font.
      const mm = (look.points * 25.4) / 72;
      x.font = `bold 100px Arial, Helvetica, "Liberation Sans", sans-serif`;
      const w = (x.measureText(letterOf(look.letters, i)).width / 100 + 0.45) * mm;
      const box = { w, h: mm * 1.15 };
      const k = 1200 / 25.4;
      const c = canvasOf(box.w * k, box.h * k);
      const y = smooth(c, true);
      y.fillStyle = "#fff";
      y.fillRect(0, 0, c.width, c.height);
      y.fillStyle = "#000";
      y.font = `bold ${mm * k}px Arial, Helvetica, "Liberation Sans", sans-serif`;
      y.fillText(letterOf(look.letters, i), mm * k * 0.22, mm * k * 0.92);
      const rgb = rgbOf(y.getImageData(0, 0, c.width, c.height).data);
      await place({ w: c.width, h: c.height, read: async (top, rows) => rgb.slice(top * c.width * 3, (top + rows) * c.width * 3) }, b.x, b.y, box.w, box.h, "Letter", () => {});
    }
  }
  doc.setTitle("Figure");
  doc.setProducer("LocalTab");
  doc.setCreator("LocalTab");
  return new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" });
}

export async function saveFigure(type: FileType, pics: Picture[], l: Layout, look: FigureLook, dpi: number, onProgress: OnProgress, stop?: AbortSignal): Promise<Blob> {
  if (type === "pdf") return makePdf(pics, l, look, dpi, onProgress, stop);
  const s = strips(pics, l, look, dpi, stop);
  if (type === "tiff") return writeTiff(s, dpi, onProgress);
  return type === "png" ? writePng(s, dpi, onProgress) : makeJpg(s, dpi, onProgress);
}
