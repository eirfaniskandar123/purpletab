import { describe, expect, it } from "vitest";
import { jpgWithDpi, pngWithDpi } from "./dpi";
import { type Strips, writePng, writeTiff } from "./strips";

/** A picture that is hard on every part of it: flat areas, a slope, and noise. */
function picture(w: number, h: number): { rgb: Uint8Array; strips: Strips } {
  const rgb = new Uint8Array(w * h * 3);
  let seed = 9;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      seed = (seed * 16807) % 2147483647;
      const o = (y * w + x) * 3;
      const zone = Math.floor((x * 3) / w);
      rgb.set(zone === 0 ? [255, 255, 255] : zone === 1 ? [x & 255, y & 255, (x + y) & 255] : [seed & 255, (seed >> 8) & 255, (seed >> 16) & 255], o);
    }
  return { rgb, strips: { w, h, read: async (y, rows) => rgb.slice(y * w * 3, (y + rows) * w * 3) } };
}
const bytes = async (b: Blob) => Buffer.from(await b.arrayBuffer());
const reader = () => import("sharp").then((m) => m.default).catch(() => null);

describe("large pictures, a strip at a time", () => {
  it.each([[1, 1], [37, 5], [1500, 700], [8001, 1000]])("writes a %i × %i TIFF and PNG another program reads back exactly", async (w, h) => {
    const sharp = await reader();
    if (!sharp) return;
    const p = picture(w, h);
    for (const [write, format] of [[writeTiff, "tiff"], [writePng, "png"]] as const) {
      const file = await bytes(await write(p.strips, 600));
      const meta = await sharp(file, { limitInputPixels: false }).metadata();
      expect([meta.format, meta.width, meta.height, Math.round(meta.density!), meta.channels, meta.hasAlpha]).toEqual([format, w, h, 600, 3, false]);
      const back = await sharp(file).raw().toBuffer();
      expect(back.length).toBe(p.rgb.length);
      expect(Buffer.compare(back, Buffer.from(p.rgb))).toBe(0);
    }
  }, 20_000);
  it("writes the sharpness into PNG and JPG files made by a browser", async () => {
    const sharp = await reader();
    if (!sharp) return;
    const raw = { create: { width: 20, height: 10, channels: 3 as const, background: "#336699" } };
    const png = await sharp(raw).png().toBuffer();
    const jpg = await sharp(raw).jpeg().toBuffer();
    expect((await sharp(await bytes(await pngWithDpi(new Blob([png as BlobPart]), 300))).metadata()).density).toBe(300);
    const made = await sharp(await bytes(await jpgWithDpi(new Blob([jpg as BlobPart]), 500))).metadata();
    expect([made.density, made.width]).toEqual([500, 20]);
  });
});
