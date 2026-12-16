import type { PictureText } from "./draw";
import type { Font } from "./types";

/**
 * Text the PDF fonts can't shape (Arabic, Hebrew, Thai, Indian scripts, emoji) is drawn by the
 * browser, which shapes it properly, and put in the PDF as a sharp picture.
 */

const SCALE = 4;
let ctx: CanvasRenderingContext2D | null = null;

const cssFont = (font: Font, size: number) => `${font.italic ? "italic " : ""}${font.bold ? "bold " : ""}${size}px "${font.name.replace(/"/g, "")}", system-ui, sans-serif`;
const RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;

function measureCtx() {
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  return ctx;
}

/** Width of text drawn as a picture, in points. */
export function measurePicture(text: string, font: Font, size: number): number {
  const c = measureCtx();
  if (!c) return [...text].length * size * 0.6;
  c.font = cssFont(font, size);
  return c.measureText(text).width;
}

/** The text as a PNG: the baseline sits 0.3 of the size above the bottom edge. */
export const pictureText: PictureText = async (text, font, size, color) => {
  const w = measurePicture(text, font, size);
  if (!w) return null;
  const h = size * 1.3;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * SCALE) + 2;
  canvas.height = Math.ceil(h * SCALE);
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.scale(SCALE, SCALE);
  c.font = cssFont(font, size);
  c.fillStyle = color;
  c.textBaseline = "alphabetic";
  c.direction = RTL.test(text) ? "rtl" : "ltr";
  c.textAlign = "start";
  c.fillText(text, c.direction === "rtl" ? w : 0, size);
  const png = await toBytes(canvas);
  return png ? { png, w: canvas.width / SCALE, h } : null;
};

/** Whether the browser can decode a picture. */
export async function canDecode(bytes: Uint8Array, mime: string): Promise<boolean> {
  try {
    (await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }))).close();
    return true;
  } catch {
    return false;
  }
}

/** A GIF, BMP or WebP picture as a PNG. */
export async function toPng(bytes: Uint8Array, mime: string): Promise<Uint8Array | null> {
  try {
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0);
    bmp.close();
    return await toBytes(canvas);
  } catch {
    return null;
  }
}

function toBytes(canvas: HTMLCanvasElement): Promise<Uint8Array | null> {
  return new Promise((resolve) =>
    canvas.toBlob(async (b) => {
      resolve(b ? new Uint8Array(await b.arrayBuffer()) : null);
    }, "image/png"),
  );
}
