import type { Page } from "@playwright/test";
import UPNG from "upng-js";

/** A PNG with a transparent background and a purple circle, made in memory. */
export function makePng(w: number, h: number): Buffer {
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inside = (x - w / 2) ** 2 + (y - h / 2) ** 2 < (Math.min(w, h) / 2.5) ** 2;
      // A gradient so compression has something to work with.
      rgba[i] = inside ? 124 + ((x * 7) % 60) : 0;
      rgba[i + 1] = inside ? 58 + ((y * 5) % 80) : 0;
      rgba[i + 2] = inside ? 237 : 0;
      rgba[i + 3] = inside ? 255 : 0;
    }
  }
  return Buffer.from(UPNG.encode([rgba.buffer], w, h, 0));
}

export const png = (name: string, w = 1200, h = 800) => ({ name, mimeType: "image/png", buffer: makePng(w, h) });

export const SVG = {
  name: "logo.svg",
  mimeType: "image/svg+xml",
  buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32"><rect width="64" height="32" rx="6" fill="#7c3aed"/></svg>'),
};

/** Choose an option in one of the site's dropdowns (SelectMenu): open it by its name, click the option. */
export async function pick(page: Page, dropdown: string, option: string | RegExp) {
  await page.getByRole("combobox", { name: dropdown, exact: true }).click();
  const name = typeof option === "string" ? new RegExp(`^${option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) : option;
  await page.getByRole("listbox", { name: dropdown }).getByRole("option", { name }).first().click();
}

/** Collect console errors, ignoring ads and analytics, which can't load in tests. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/googlesyndication|adtrafficquality|doubleclick|cloudflareinsights|Failed to load resource/.test(t)) return;
    // Theme Studio's preview frames run no scripts on purpose; Playwright's own helper script is blocked there.
    if (/Blocked script execution in 'about:srcdoc'/.test(t)) return;
    errors.push(t);
  });
  return errors;
}

/** Insert a minimal EXIF block (camera make) into a JPEG, right after the start marker. */
export function jpegWithExif(jpeg: Buffer, make: string): Buffer {
  const text = Buffer.from(`${make}\0`, "latin1");
  const tiff = Buffer.alloc(26 + text.length);
  tiff.write("II", 0, "latin1");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4); // IFD0 offset
  tiff.writeUInt16LE(1, 8); // one entry
  tiff.writeUInt16LE(0x010f, 10); // Make
  tiff.writeUInt16LE(2, 12); // ASCII
  tiff.writeUInt32LE(text.length, 14);
  tiff.writeUInt32LE(26, 18); // value offset
  tiff.writeUInt32LE(0, 22); // no next IFD
  text.copy(tiff, 26);
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const marker = Buffer.alloc(4);
  marker.writeUInt16BE(0xffe1, 0);
  marker.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), marker, payload, jpeg.subarray(2)]);
}

/** An opaque PNG: a plain background with a solid box in the middle (for background removal and palettes). */
export function pngWithBox(name: string, w = 400, h = 300, bg = [255, 255, 255], box = [220, 30, 60]) {
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = x > w * 0.3 && x < w * 0.7 && y > h * 0.3 && y < h * 0.7;
      const c = inside ? box : bg;
      rgba.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
    }
  }
  return { name, mimeType: "image/png", buffer: Buffer.from(UPNG.encode([rgba.buffer], w, h, 0)) };
}

/** Decode a downloaded PNG into width, height and RGBA bytes. */
export function readPng(buf: Buffer) {
  const img = UPNG.decode(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  return { width: img.width, height: img.height, rgba: new Uint8Array(UPNG.toRGBA8(img)[0]) };
}

/** Drops files the way a desktop does, anywhere on the page. */
export const drop = (page: Page, files: { name: string; mimeType: string; buffer: Buffer }[], on = "footer") =>
  page.locator(on).first().evaluate(
    (el, list) => {
      const data = new DataTransfer();
      for (const f of list) data.items.add(new File([Uint8Array.from(atob(f.body), (c) => c.charCodeAt(0))], f.name, { type: f.type }));
      for (const type of ["dragover", "drop"]) el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
    },
    files.map((f) => ({ name: f.name, type: f.mimeType, body: f.buffer.toString("base64") })),
  );
