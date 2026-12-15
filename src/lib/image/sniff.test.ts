import { describe, expect, it } from "vitest";
import { gifFrames, looksLikeSvg, sniffBytes, sniffImage } from "./sniff";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

/** A tiny 1 × 1 GIF with n frames, each with a graphic control extension like animated GIFs have. */
function gif(n: number): Uint8Array {
  const frame = [0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00];
  return bytes("GIF89a", [1, 0, 1, 0, 0x80, 0, 0], [0, 0, 0, 255, 255, 255], ...Array.from({ length: n }, () => frame), [0x3b]);
}

describe("sniffBytes", () => {
  it("knows each image type by its first bytes", () => {
    expect(sniffBytes(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffBytes(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffBytes(bytes("GIF87a"))).toBe("image/gif");
    expect(sniffBytes(bytes("GIF89a"))).toBe("image/gif");
    expect(sniffBytes(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "))).toBe("image/webp");
    expect(sniffBytes(bytes("BM", [0, 0, 0, 0]))).toBe("image/bmp");
  });

  it("tells AVIF from HEIC by the brands in the ftyp box", () => {
    expect(sniffBytes(bytes(u32(28), "ftypavif", [0, 0, 0, 0], "avifmif1miaf"))).toBe("image/avif");
    // An AVIF that names the general brand first and avif among the others.
    expect(sniffBytes(bytes(u32(24), "ftypmif1", [0, 0, 0, 0], "avifmiaf"))).toBe("image/avif");
    expect(sniffBytes(bytes(u32(24), "ftypheic", [0, 0, 0, 0], "mif1heic"))).toBe("image/heic");
    expect(sniffBytes(bytes(u32(24), "ftypmif1", [0, 0, 0, 0], "mif1heic"))).toBe("image/heic");
    // A video is an ISO media file too, but not an image.
    expect(sniffBytes(bytes(u32(24), "ftypisom", [0, 0, 0, 0], "isomiso2"))).toBeNull();
  });

  it("says null for files that aren't images", () => {
    expect(sniffBytes(bytes("%PDF-1.7"))).toBeNull();
    expect(sniffBytes(bytes("PK", [3, 4]))).toBeNull();
    expect(sniffBytes(bytes("hello"))).toBeNull();
    expect(sniffBytes(new Uint8Array(0))).toBeNull();
  });
});

describe("looksLikeSvg", () => {
  it("finds SVG text, with or without an XML line", () => {
    expect(looksLikeSvg('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).toBe(true);
    expect(looksLikeSvg('﻿  <?xml version="1.0"?>\n<svg viewBox="0 0 1 1"/>')).toBe(true);
    expect(looksLikeSvg("<html><body>svg</body></html>")).toBe(false);
    expect(looksLikeSvg("just text with <svg> later")).toBe(false);
  });
});

describe("sniffImage", () => {
  it("goes by the bytes, not the name or type", async () => {
    const fake = new File([gif(1) as Uint8Array<ArrayBuffer>], "photo.png", { type: "image/png" });
    expect(await sniffImage(fake)).toBe("image/gif");
    expect(await sniffImage(new File(["<svg></svg>"], "a.svg"))).toBe("image/svg+xml");
    expect(await sniffImage(new File(["not an image"], "a.jpg", { type: "image/jpeg" }))).toBeNull();
  });
});

describe("gifFrames", () => {
  it("counts frames, and stops once it knows the GIF moves", () => {
    expect(gifFrames(gif(1))).toBe(1);
    expect(gifFrames(gif(2))).toBe(2);
    expect(gifFrames(gif(5))).toBe(2);
    expect(gifFrames(gif(5), 10)).toBe(5);
  });

  it("is 0 for anything that isn't a GIF", () => {
    expect(gifFrames(bytes([0xff, 0xd8, 0xff]))).toBe(0);
  });
});
