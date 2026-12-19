/** Decode a file for the pipeline. Raster images become an ImageBitmap with phone rotation (EXIF) applied. */

export interface Decoded {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  /** SVG: drawn directly at the output size, so it must stay on the main thread. */
  vector: boolean;
}

export function isSvg(file: File) {
  return file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
}

/** iPhone photos. Windows and Android often report an empty type, so the extension counts too. */
export function isHeic(file: File) {
  return /^image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

/** The type used for "this tool accepts…" checks. */
export function fileType(file: File): string {
  if (isSvg(file)) return "image/svg+xml";
  if (isHeic(file)) return "image/heic";
  return file.type;
}

/** Give SVGs without width/height an intrinsic size from their viewBox, so they rasterise at the right size. */
export function normalizeSvg(text: string): { svg: string; width: number; height: number } {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const el = doc.documentElement;
  if (el.nodeName.toLowerCase() !== "svg") throw new Error("Not a valid SVG file");
  const vb = el.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);
  const num = (v: string | null) => (v && !v.includes("%") ? parseFloat(v) : NaN);
  let w = num(el.getAttribute("width"));
  let h = num(el.getAttribute("height"));
  if (vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    if (!(w > 0) && !(h > 0)) {
      w = vb[2];
      h = vb[3];
    } else if (!(w > 0)) w = (h * vb[2]) / vb[3];
    else if (!(h > 0)) h = (w * vb[3]) / vb[2];
  }
  if (!(w > 0) || !(h > 0)) {
    w = 300;
    h = 150;
  }
  el.setAttribute("width", String(w));
  el.setAttribute("height", String(h));
  return { svg: new XMLSerializer().serializeToString(el), width: w, height: h };
}

/**
 * HEIC: Safari decodes it natively. Other browsers use heic-to (libheif, LGPL-3.0), loaded only when an
 * iPhone photo is added. Its "csp" build needs no eval or WebAssembly, so the site's CSP stays strict.
 */
async function decodeHeic(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    /* not supported natively: use the bundled decoder */
  }
  const { heicTo } = await import("heic-to/csp");
  try {
    return await heicTo({ blob: file, type: "bitmap" });
  } catch {
    throw new Error("Couldn't read this HEIC photo. It may be damaged, or a Live Photo video.");
  }
}

export async function decode(file: File): Promise<Decoded> {
  if (isSvg(file)) {
    const { svg, width, height } = normalizeSvg(await file.text());
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    return { source: img, width, height, vector: true };
  }
  const bitmap = isHeic(file) ? await decodeHeic(file) : await createImageBitmap(file, { imageOrientation: "from-image" });
  return { source: bitmap, width: bitmap.width, height: bitmap.height, vector: false };
}

/** Size, plus a small JPG preview for formats an <img> can't show (HEIC outside Safari). */
export async function inspect(file: File): Promise<{ width: number; height: number; preview?: string }> {
  if (isSvg(file)) {
    const { width, height } = normalizeSvg(await file.text());
    return { width: Math.round(width), height: Math.round(height) };
  }
  if (!isHeic(file)) {
    const b = await createImageBitmap(file);
    const d = { width: b.width, height: b.height };
    b.close();
    return d;
  }
  const d = await decode(file);
  const bmp = d.source as ImageBitmap;
  const k = Math.min(1, 480 / Math.max(d.width, d.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(d.width * k));
  c.height = Math.max(1, Math.round(d.height * k));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
  return { width: d.width, height: d.height, preview: blob ? URL.createObjectURL(blob) : undefined };
}

/** Draw any supported image file onto a canvas, scaled down so its longest side is at most maxSide and it has at most maxArea pixels. */
export async function fileToCanvas(file: File, maxSide = Infinity, maxArea = Infinity): Promise<HTMLCanvasElement> {
  const d = await decode(file);
  const k = Math.min(1, maxSide / Math.max(d.width, d.height), Math.sqrt(maxArea / (d.width * d.height)));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(d.width * k));
  c.height = Math.max(1, Math.round(d.height * k));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(d.source, 0, 0, c.width, c.height);
  if (d.source instanceof ImageBitmap) d.source.close();
  return c;
}

export function canvasToBlob(c: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error(`Could not save as ${mime}`))), mime, quality));
}
