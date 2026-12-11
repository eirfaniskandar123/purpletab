import type { PDFDocument, PDFObject, PDFRawStream, PDFRef } from "pdf-lib";
import { openPdf, stamp } from "./open";

export type Level = "strong" | "balanced" | "light";

/** Longest side in pixels and JPG quality for each level. Text and drawings are never touched. */
export const LEVELS: Record<Level, { maxSide: number; quality: number }> = {
  strong: { maxSide: 1200, quality: 0.55 },
  balanced: { maxSide: 1800, quality: 0.7 },
  light: { maxSide: 2600, quality: 0.82 },
};

/** A picture inside the PDF that can be shrunk. */
export interface PdfImage {
  ref: PDFRef;
  stream: PDFRawStream;
  width: number;
  height: number;
  /** 1 = grey, 3 = colour. */
  colors: 1 | 3;
  /** "jpeg": the bytes are a JPG file. "flate": zlib-packed pixels, maybe with a PNG predictor. */
  kind: "jpeg" | "flate";
  predictor: number;
  bytes: Uint8Array;
}

/** Pictures smaller than this are left alone: shrinking them saves almost nothing. */
const MIN_BYTES = 16 * 1024;

/**
 * Find the pictures that can be safely re-encoded: 8-bit grey or RGB, stored as JPG or Flate,
 * not used as a mask, and with no colour tricks (Decode arrays, colour-key masks, CMYK, palettes).
 */
export async function findImages(doc: PDFDocument): Promise<PdfImage[]> {
  const { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef } = await import("pdf-lib");
  const ctx = doc.context;
  const N = (s: string) => PDFName.of(s);
  const look = (o: PDFObject | undefined) => (o instanceof PDFRef ? ctx.lookup(o) : o);
  const num = (o: PDFObject | undefined) => {
    const v = look(o);
    return v instanceof PDFNumber ? v.asNumber() : undefined;
  };
  const objects = ctx.enumerateIndirectObjects();

  // Masks must stay grey and lossless, so never touch a stream that something uses as SMask or Mask.
  const masks = new Set<string>();
  for (const [, obj] of objects) {
    if (!(obj instanceof PDFRawStream)) continue;
    for (const key of ["SMask", "Mask"]) {
      const m = obj.dict.get(N(key));
      if (m instanceof PDFRef) masks.add(m.toString());
    }
  }

  const colorsOf = (cs: PDFObject | undefined): 1 | 3 | undefined => {
    const v = look(cs);
    if (v === N("DeviceRGB")) return 3;
    if (v === N("DeviceGray")) return 1;
    if (v instanceof PDFArray && v.size() === 2 && look(v.get(0)) === N("ICCBased")) {
      const icc = look(v.get(1));
      const n = icc instanceof PDFRawStream ? num(icc.dict.get(N("N"))) : undefined;
      return n === 3 ? 3 : n === 1 ? 1 : undefined;
    }
    return undefined;
  };

  const found: PdfImage[] = [];
  for (const [ref, obj] of objects) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    if (look(d.get(N("Subtype"))) !== N("Image") || masks.has(ref.toString())) continue;
    if (d.has(N("Decode")) || d.has(N("ImageMask")) || look(d.get(N("Mask"))) instanceof PDFArray) continue;
    if (num(d.get(N("BitsPerComponent"))) !== 8) continue;
    const width = num(d.get(N("Width")));
    const height = num(d.get(N("Height")));
    const colors = colorsOf(d.get(N("ColorSpace")));
    if (!width || !height || !colors || obj.contents.length < MIN_BYTES) continue;

    let filter = look(d.get(N("Filter")));
    let parms = look(d.get(N("DecodeParms")));
    if (filter instanceof PDFArray) {
      if (filter.size() !== 1) continue;
      filter = look(filter.get(0));
      parms = parms instanceof PDFArray ? look(parms.get(0)) : parms;
    }
    if (filter === N("DCTDecode")) {
      found.push({ ref, stream: obj, width, height, colors, kind: "jpeg", predictor: 1, bytes: obj.contents });
    } else if (filter === N("FlateDecode")) {
      const p = parms instanceof PDFDict ? parms : undefined;
      const predictor = num(p?.get(N("Predictor"))) ?? 1;
      if (predictor !== 1 && predictor < 10) continue; // TIFF predictor: rare, skip it.
      // A PNG predictor must describe the same rows as the picture itself.
      if (predictor >= 10 && ((num(p?.get(N("Colors"))) ?? 1) !== colors || (num(p?.get(N("BitsPerComponent"))) ?? 8) !== 8 || (num(p?.get(N("Columns"))) ?? 1) !== width)) continue;
      found.push({ ref, stream: obj, width, height, colors, kind: "flate", predictor, bytes: obj.contents });
    }
  }
  return found;
}

/** Undo PNG row filters (PDF predictors 10 to 15) on 8-bit samples. */
export function unpredict(data: Uint8Array, width: number, height: number, colors: number): Uint8Array {
  const bpp = colors;
  const row = width * colors;
  const out = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const type = data[y * (row + 1)];
    const src = y * (row + 1) + 1;
    const dst = y * row;
    for (let x = 0; x < row; x++) {
      const raw = data[src + x] ?? 0;
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst - row + x] : 0;
      const c = x >= bpp && y > 0 ? out[dst - row + x - bpp] : 0;
      let v: number;
      if (type === 1) v = raw + a;
      else if (type === 2) v = raw + b;
      else if (type === 3) v = raw + ((a + b) >> 1);
      else if (type === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v = raw + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else v = raw;
      out[dst + x] = v & 255;
    }
  }
  return out;
}

/** Turns one picture into smaller JPG bytes, or null to keep it. Runs in the browser (canvas). */
export type Recode = (img: PdfImage, level: { maxSide: number; quality: number }) => Promise<{ bytes: Uint8Array; width: number; height: number } | null>;

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The browser recoder: decode with the browser, scale down on a canvas, save as JPG. */
export const canvasRecode: Recode = async (img, { maxSide, quality }) => {
  let source: CanvasImageSource;
  if (img.kind === "jpeg") {
    const bmp = await createImageBitmap(new Blob([img.bytes as BlobPart], { type: "image/jpeg" }));
    // A JPG with a rotation note would come out turned. Keep such pictures as they are.
    if (bmp.width !== img.width || bmp.height !== img.height) return null;
    source = bmp;
  } else {
    let px = await inflate(img.bytes);
    if (img.predictor >= 10) px = unpredict(px, img.width, img.height, img.colors);
    if (px.length < img.width * img.height * img.colors) return null;
    const rgba = new ImageData(img.width, img.height);
    for (let i = 0, j = 0; i < img.width * img.height; i++, j += img.colors) {
      const r = px[j];
      rgba.data[i * 4] = r;
      rgba.data[i * 4 + 1] = img.colors === 3 ? px[j + 1] : r;
      rgba.data[i * 4 + 2] = img.colors === 3 ? px[j + 2] : r;
      rgba.data[i * 4 + 3] = 255;
    }
    const full = document.createElement("canvas");
    full.width = img.width;
    full.height = img.height;
    full.getContext("2d")!.putImageData(rgba, 0, 0);
    source = full;
  }
  const k = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(source, 0, 0, c.width, c.height);
  if ("close" in source) source.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
  if (!blob) return null;
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: c.width, height: c.height };
};

export interface CompressResult {
  bytes: Uint8Array;
  images: number;
  shrunk: number;
}

/** Shrink the pictures in a PDF. Text, fonts, links and drawings are copied as they are, so text stays selectable. */
export async function compressPdf(
  input: Uint8Array,
  level: Level,
  { recode = canvasRecode, onProgress }: { recode?: Recode; onProgress?: (done: number, total: number) => void } = {},
): Promise<CompressResult> {
  const { PDFName, PDFNumber, PDFRawStream } = await import("pdf-lib");
  const doc = await openPdf(input);
  const images = await findImages(doc);
  let shrunk = 0;
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    const out = await recode(img, LEVELS[level]).catch(() => null);
    // Only swap when the new picture is clearly smaller.
    if (out && out.bytes.length < img.bytes.length * 0.9) {
      const dict = img.stream.dict.clone(doc.context);
      dict.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
      dict.delete(PDFName.of("DecodeParms"));
      dict.set(PDFName.of("Width"), PDFNumber.of(out.width));
      dict.set(PDFName.of("Height"), PDFNumber.of(out.height));
      dict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
      dict.set(PDFName.of("BitsPerComponent"), PDFNumber.of(8));
      dict.delete(PDFName.of("Length"));
      doc.context.assign(img.ref, PDFRawStream.of(dict, out.bytes));
      shrunk++;
    }
    onProgress?.(i + 1, images.length);
  }
  stamp(doc);
  return { bytes: await doc.save({ useObjectStreams: true }), images: images.length, shrunk };
}
