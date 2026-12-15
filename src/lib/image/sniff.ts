/**
 * What an image file really is, from its first bytes, not its name. Windows and most browsers give a file its type from
 * the extension, so a GIF renamed to .png says it's a PNG. The tools check this, so each one only gets what it can use.
 */

/** How many bytes from the start of a file are enough to tell. */
export const SNIFF_BYTES = 64;

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));

/** The image type the bytes start with, or null when they aren't an image this site opens. SVG is text, so it's checked apart. */
export function sniffBytes(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a) return "image/png";
  if (b.length >= 6 && (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a")) return "image/gif";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "image/webp";
  if (b.length >= 2 && ascii(b, 0, 2) === "BM") return "image/bmp";
  // AVIF and HEIC are both ISO media files: a "ftyp" box names the main brand, then the compatible ones.
  if (b.length >= 12 && ascii(b, 4, 4) === "ftyp") {
    const size = Math.min(b.length, (b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]);
    const brands: string[] = [ascii(b, 8, 4)];
    for (let at = 16; at + 4 <= size; at += 4) brands.push(ascii(b, at, 4));
    if (brands.some((x) => x === "avif" || x === "avis")) return "image/avif";
    if (brands.some((x) => ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"].includes(x))) return "image/heic";
  }
  return null;
}

/** Whether text looks like an SVG: an XML or <svg> start, with an <svg> tag near the top. */
export function looksLikeSvg(text: string): boolean {
  const t = text.replace(/^﻿/, "").trimStart();
  return t.startsWith("<") && /<svg[\s>]/i.test(t);
}

/** The image type a file really is: from its bytes, or "image/svg+xml" for SVG text. null when it isn't an image. */
export async function sniffImage(file: Blob): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  const t = sniffBytes(head);
  if (t) return t;
  return looksLikeSvg(await file.slice(0, 4096).text()) ? "image/svg+xml" : null;
}

/**
 * Whether a GIF has more than one frame. Walks the blocks after the header: each image is a 0x2C block, and
 * extensions (0x21) and image data are runs of sub-blocks that end with a zero.
 */
export function gifFrames(b: Uint8Array, stopAt = 2): number {
  if (b.length < 13 || sniffBytes(b) !== "image/gif") return 0;
  let at = 13;
  if (b[10] & 0x80) at += 3 * (1 << ((b[10] & 0x07) + 1));
  const skipBlocks = () => {
    while (at < b.length && b[at] !== 0) at += b[at] + 1;
    at++;
  };
  let frames = 0;
  while (at < b.length) {
    const kind = b[at];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      at += 2;
      skipBlocks();
    } else if (kind === 0x2c) {
      if (++frames >= stopAt) return frames;
      const packed = b[at + 9];
      at += 10;
      if (packed & 0x80) at += 3 * (1 << ((packed & 0x07) + 1));
      at++; // the LZW code size
      skipBlocks();
    } else break;
  }
  return frames;
}

export async function isAnimatedGif(file: Blob): Promise<boolean> {
  return gifFrames(new Uint8Array(await file.arrayBuffer())) > 1;
}
