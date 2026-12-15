import { describe, expect, it } from "vitest";
import { PLAIN_BORDER, applyAlpha, borderMatch, buildAlpha, colourDistance, detectBackground } from "./image/background";
import { blockSize, rectFrom } from "./image/obscure";
import { exportPalette, extractPalette, hslString, oklabToRgb, rgbToOklab } from "./image/palette";
import { markPosition, tilePositions } from "./image/pipeline";
import { SOCIAL_PRESETS, containRect, coverRect, presetFileName } from "./image/social";
import { layoutPage } from "./pdf/layout";
import { blank, fill, isValidGrid, line, paint, resample, toRgba } from "./pixel/editor";
import { PALETTES, TEMPLATES, templatePixels } from "./pixel/templates";

/** w × h RGBA image filled with one colour, with an optional rectangle in another colour. */
function image(w: number, h: number, bg: number[], box?: { x: number; y: number; w: number; h: number; c: number[] }) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inBox = box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
      const c = inBox ? box.c : bg;
      d.set([c[0], c[1], c[2], c[3] ?? 255], (y * w + x) * 4);
    }
  return d;
}

describe("pixel editor", () => {
  it("every starter character is a full 16 × 16 grid with mapped colours", () => {
    expect(TEMPLATES).toHaveLength(10);
    for (const t of TEMPLATES) {
      expect(t.rows, t.name).toHaveLength(16);
      for (const r of t.rows) expect(r.length, `${t.name}: ${r}`).toBe(16);
      for (const ch of new Set(t.rows.join(""))) if (ch !== ".") expect(t.map[ch], `${t.name} uses "${ch}"`).toBeTruthy();
      expect(isValidGrid({ n: 16, px: templatePixels(t) })).toBe(true);
    }
  });

  it("palettes hold 16 valid colours each", () => {
    for (const [name, list] of Object.entries(PALETTES)) {
      expect(list, name).toHaveLength(16);
      for (const c of list) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("mirror paints both sides", () => {
    const px = paint(blank(16), 16, 2, 5, "#ff0000", true);
    expect(px[5 * 16 + 2]).toBe("#ff0000");
    expect(px[5 * 16 + 13]).toBe("#ff0000");
    expect(px.filter(Boolean)).toHaveLength(2);
  });

  it("fill stays inside the connected area", () => {
    let px = blank(4);
    for (let y = 0; y < 4; y++) px[y * 4 + 2] = "#000000"; // a wall in column 2
    px = fill(px, 4, 0, 0, "#00ff00");
    expect(px[0]).toBe("#00ff00");
    expect(px[3 * 4 + 1]).toBe("#00ff00");
    expect(px[3]).toBe(null); // right of the wall
  });

  it("line connects cells without gaps", () => {
    const pts = line({ x: 0, y: 0 }, { x: 5, y: 2 });
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts.at(-1)).toEqual({ x: 5, y: 2 });
    for (let i = 1; i < pts.length; i++) {
      expect(Math.abs(pts[i].x - pts[i - 1].x)).toBeLessThanOrEqual(1);
      expect(Math.abs(pts[i].y - pts[i - 1].y)).toBeLessThanOrEqual(1);
    }
  });

  it("16 → 32 → 16 gives back the same picture", () => {
    const px = templatePixels(TEMPLATES[0]);
    expect(resample(resample(px, 16, 32), 32, 16)).toEqual(px);
  });

  it("rejects broken saved drafts", () => {
    expect(isValidGrid({ n: 16, px: blank(16) })).toBe(true);
    expect(isValidGrid({ n: 12, px: blank(12) })).toBe(false);
    expect(isValidGrid({ n: 16, px: ["javascript:alert(1)", ...blank(16).slice(1)] })).toBe(false);
  });

  it("converts to RGBA", () => {
    const d = toRgba(["#ff8000", null], 1);
    expect(Array.from(d.slice(0, 4))).toEqual([255, 128, 0, 255]);
  });
});

describe("remove background", () => {
  const W = 20;
  const H = 20;
  const red = { x: 6, y: 6, w: 8, h: 8, c: [220, 30, 40] };

  it("finds the border colour", () => {
    expect(detectBackground(image(W, H, [250, 250, 250], red), W, H)).toEqual([250, 250, 250]);
  });

  it("clears the background and keeps the subject", () => {
    const d = image(W, H, [255, 255, 255], red);
    const a = buildAlpha(d, W, H, { background: [255, 255, 255], tolerance: 15, softness: 10, global: false, seeds: [] });
    expect(a[0]).toBe(0);
    expect(a[10 * W + 10]).toBe(255);
  });

  it("keeps enclosed holes unless 'everywhere' is on", () => {
    const d = image(W, H, [255, 255, 255], red);
    d.set([255, 255, 255, 255], (10 * W + 10) * 4); // a white pixel inside the red box
    const opts = { background: [255, 255, 255] as [number, number, number], tolerance: 15, softness: 10, seeds: [] };
    expect(buildAlpha(d, W, H, { ...opts, global: false })[10 * W + 10]).toBe(255);
    expect(buildAlpha(d, W, H, { ...opts, global: true })[10 * W + 10]).toBe(0);
  });

  it("a clicked spot removes that area too", () => {
    const d = image(W, H, [255, 255, 255], red);
    const a = buildAlpha(d, W, H, { background: [255, 255, 255], tolerance: 15, softness: 10, global: false, seeds: [{ x: 10, y: 10 }] });
    expect(a[10 * W + 10]).toBe(0);
  });

  it("takes the background tint out of soft edge pixels", () => {
    // A pink pixel that is half red, half white, on white: at alpha 0.5 it becomes pure red.
    const out = applyAlpha(new Uint8ClampedArray([238, 143, 148, 255]), new Uint8ClampedArray([128]), [255, 255, 255]);
    expect(out[0]).toBeGreaterThan(215);
    expect(out[1]).toBeLessThan(40);
    expect(out[3]).toBe(128);
  });

  it("leaves the tint alone when there is no background colour (Auto mode)", () => {
    const out = applyAlpha(new Uint8ClampedArray([238, 143, 148, 255]), new Uint8ClampedArray([128]), null);
    expect(Array.from(out)).toEqual([238, 143, 148, 128]);
  });

  it("tells a plain background from a busy one by its edges", () => {
    const plain = image(W, H, [255, 255, 255], red);
    expect(borderMatch(plain, W, H, [255, 255, 255])).toBe(1);
    const busy = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) busy.set([(i * 97) % 256, (i * 57) % 256, (i * 31) % 256, 255], i * 4);
    expect(borderMatch(busy, W, H, detectBackground(busy, W, H))).toBeLessThan(PLAIN_BORDER);
  });

  it("measures colour distance", () => {
    expect(colourDistance(10, 20, 30, 10, 20, 30)).toBe(0);
    expect(colourDistance(0, 0, 0, 255, 255, 255)).toBeGreaterThan(700);
  });
});

describe("colour palette", () => {
  it("round-trips OKLab", () => {
    for (const c of [
      [255, 0, 0],
      [12, 200, 90],
      [124, 58, 237],
      [255, 255, 255],
      [0, 0, 0],
    ] as [number, number, number][]) {
      expect(oklabToRgb(rgbToOklab(...c))).toEqual(c);
    }
  });

  it("finds the main colours and their share", () => {
    const d = image(10, 10, [255, 0, 0], { x: 0, y: 0, w: 10, h: 3, c: [0, 0, 255] });
    const p = extractPalette(d, 2);
    expect(p.map((s) => s.hex)).toEqual(["#ff0000", "#0000ff"]);
    expect(p[0].share).toBeCloseTo(0.7, 1);
  });

  it("returns fewer swatches than asked when the image has fewer colours", () => {
    expect(extractPalette(image(4, 4, [10, 20, 30]), 8)).toHaveLength(1);
  });

  it("ignores transparent pixels", () => {
    expect(extractPalette(image(4, 4, [0, 0, 0, 0]), 5)).toEqual([]);
  });

  it("exports code", () => {
    const sw = [{ hex: "#7c3aed", rgb: [124, 58, 237] as [number, number, number], share: 1 }];
    expect(exportPalette(sw, "css")).toContain("--color-1: #7c3aed;");
    expect(exportPalette(sw, "scss")).toBe("$color-1: #7c3aed;");
    expect(JSON.parse(exportPalette(sw, "json"))[0].hex).toBe("#7c3aed");
    expect(hslString([255, 0, 0])).toBe("hsl(0 100% 50%)");
  });
});

describe("social media sizes", () => {
  it("cover crops to the target shape around the anchor", () => {
    expect(coverRect(2000, 1000, 1080, 1080)).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 });
    expect(coverRect(2000, 1000, 1080, 1080, 0, 0.5).sx).toBe(0);
    expect(coverRect(1000, 2000, 1280, 720, 0.5, 0)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 563 });
  });

  it("contain fits the whole image, centred", () => {
    expect(containRect(1000, 1000, 1600, 900)).toEqual({ dx: 350, dy: 0, dw: 900, dh: 900 });
  });

  it("has sensible presets and file names", () => {
    expect(new Set(SOCIAL_PRESETS.map((p) => p.id)).size).toBe(SOCIAL_PRESETS.length);
    expect(SOCIAL_PRESETS.some((p) => p.common)).toBe(true);
    expect(presetFileName(SOCIAL_PRESETS[0], "jpg")).toBe("instagram-square-post-1080x1080.jpg");
  });
});

describe("image to PDF layout", () => {
  it("fits a landscape photo on a landscape A4 page in auto mode", () => {
    const l = layoutPage(4000, 3000, { size: "a4", orientation: "auto", margin: "none" });
    expect(l.pageW).toBeGreaterThan(l.pageH);
    expect(l.w).toBeCloseTo(l.pageH * (4 / 3), 0);
  });

  it("keeps the margin and centres the image", () => {
    const l = layoutPage(1000, 1000, { size: "letter", orientation: "portrait", margin: "small" });
    expect(l.w).toBeCloseTo(612 - 2 * 28.35, 1);
    expect(l.x).toBeCloseTo((l.pageW - l.w) / 2, 5);
    expect(l.y).toBeCloseTo((l.pageH - l.h) / 2, 5);
  });

  it("'fit to image' makes the page the image size at 96 dpi", () => {
    expect(layoutPage(800, 600, { size: "fit", orientation: "auto", margin: "none" })).toMatchObject({ pageW: 600, pageH: 450 });
  });
});

describe("watermark and blur geometry", () => {
  it("places marks in corners with a margin", () => {
    expect(markPosition(1000, 800, 100, 40, "tl", 20)).toEqual({ x: 20, y: 20 });
    expect(markPosition(1000, 800, 100, 40, "br", 20)).toEqual({ x: 880, y: 740 });
    expect(markPosition(1000, 800, 100, 40, "mc", 20)).toEqual({ x: 450, y: 380 });
  });

  it("tiles cover the whole image", () => {
    const pts = tilePositions(1000, 500, 100, 30);
    expect(pts.length).toBeGreaterThan(20);
    expect(Math.min(...pts.map((p) => p.x))).toBeLessThan(-500);
    expect(Math.max(...pts.map((p) => p.y))).toBeGreaterThan(250);
  });

  it("builds clamped rectangles from any drag direction", () => {
    expect(rectFrom({ x: 50, y: 60 }, { x: 10, y: -5 }, 100, 100)).toEqual({ x: 10, y: 0, w: 40, h: 60 });
    expect(rectFrom({ x: 90, y: 90 }, { x: 150, y: 120 }, 100, 100)).toEqual({ x: 90, y: 90, w: 10, h: 10 });
  });

  it("uses bigger blocks for bigger images and stronger settings", () => {
    expect(blockSize(80, 4000, 3000)).toBeGreaterThan(blockSize(80, 800, 600));
    expect(blockSize(90, 800, 600)).toBeGreaterThan(blockSize(10, 800, 600));
  });
});
