import { describe, expect, it } from "vitest";
import { cellRects, LAYOUTS, layoutFor, placeIn } from "./collage";
import { encodeGif, gifFrameSize } from "./gif";

describe("collage", () => {
  it("leaves an even gap between cells and round the edge", () => {
    const [a, b] = cellRects(layoutFor(2), 1000, 500, 20);
    expect(a).toEqual({ x: 20, y: 20, w: 470, h: 460 });
    expect(b.x - (a.x + a.w)).toBe(20);
    expect(1000 - (b.x + b.w)).toBe(20);
  });

  it("covers the canvas with no gap", () => {
    const cells = cellRects(LAYOUTS.find((l) => l.id === "9-grid")!, 900, 900, 0);
    expect(cells.reduce((s, c) => s + c.w * c.h, 0)).toBe(900 * 900);
  });

  it("picks a layout for the number of photos", () => {
    expect(layoutFor(3).cells).toHaveLength(3);
    expect(layoutFor(7).cells).toHaveLength(9);
    expect(layoutFor(20).id).toBe("9-grid");
  });

  it("fills a cell by cropping, or fits by shrinking", () => {
    const box = { x: 0, y: 0, w: 100, h: 100 };
    expect(placeIn(200, 100, box, "fill")).toEqual({ x: -50, y: 0, w: 200, h: 100 });
    expect(placeIn(200, 100, box, "fit")).toEqual({ x: 0, y: 25, w: 100, h: 50 });
  });
});

describe("GIF maker", () => {
  it("sizes frames from the first image", () => {
    expect(gifFrameSize(1600, 900, 480)).toEqual({ w: 480, h: 270 });
  });

  it("writes a looping GIF", async () => {
    const red = new Uint8ClampedArray(4 * 4 * 4).map((_, i) => (i % 4 === 0 || i % 4 === 3 ? 255 : 0));
    const blue = new Uint8ClampedArray(4 * 4 * 4).map((_, i) => (i % 4 === 2 || i % 4 === 3 ? 255 : 0));
    let progress = 0;
    const blob = await encodeGif([red, blue], 4, 4, { delay: 500, loop: true }, (n) => (progress = n));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("GIF89a")).toBe(true);
    expect(text).toContain("NETSCAPE2.0"); // the loop block
    expect(progress).toBe(2);
  });
});
