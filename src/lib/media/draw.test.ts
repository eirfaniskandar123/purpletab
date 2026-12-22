import { describe, expect, it } from "vitest";
import { cropRect, fitRect, logoAlpha, logoBox, logoSpot, textDirection } from "./draw";
import { clock, keepBps } from "./plan";

const wide = { w: 1920, h: 1080 };

it("knows which way a text runs", () => {
  expect(["Hello!", "مرحبا بكم!", "שלום.", "1. שלום", "2026 (OK) مرحبا", "你好", "", "123"].map(textDirection)).toEqual(["ltr", "rtl", "rtl", "rtl", "ltr", "ltr", "ltr", "ltr"]);
});

describe("logo", () => {
  const logo = { w: 400, h: 200 };
  const spec = { x: 1, y: 0, size: 20, gap: 5 };
  it("sits inside the gap", () => {
    expect(logoBox(spec, wide, logo)).toEqual({ x: 1920 - 96 - 384, y: 96, w: 384, h: 192 });
    // The same spot and share on any size of the picture.
    const small = logoBox(spec, { w: 640, h: 360 }, logo);
    expect(small.x * 3).toBeCloseTo(1440);
    expect(small.w * 3).toBeCloseTo(384);
  });
  it("never leaves the picture, however tall it is", () => {
    for (const shape of [{ w: 100, h: 900 }, { w: 900, h: 20 }, logo])
      for (const x of [0, 0.5, 1])
        for (const size of [5, 60]) {
          const b = logoBox({ x, y: 1, size, gap: 12 }, wide, shape);
          expect(b.x).toBeGreaterThanOrEqual(-0.001);
          expect(b.y).toBeGreaterThanOrEqual(-0.001);
          expect(b.x + b.w).toBeLessThanOrEqual(1920.001);
          expect(b.y + b.h).toBeLessThanOrEqual(1080.001);
          expect(b.w / b.h).toBeCloseTo(shape.w / shape.h);
        }
  });
  it("snaps to corners and otherwise stays where it's dropped", () => {
    expect(logoSpot(spec, wide, logo, 100, 90)).toEqual({ x: 0, y: 0 });
    expect(logoSpot(spec, wide, logo, 5000, -50)).toEqual({ x: 1, y: 0 });
    const free = logoSpot(spec, wide, logo, 500, 400);
    const b = logoBox({ ...spec, ...free }, wide, logo);
    expect([b.x, b.y]).toEqual([expect.closeTo(500), expect.closeTo(400)]);
  });
  it("shows and fades with its part", () => {
    const s = { part: [2, 6] as [number, number], fade: true, strength: 80 };
    expect([1.9, 2, 2.25, 4, 5.75, 6.1].map((t) => logoAlpha(s, t))).toEqual([0, 0, 0.4, 0.8, 0.4, 0]);
    expect(logoAlpha({ ...s, fade: false }, 2)).toBe(0.8);
    expect(logoAlpha({ ...s, part: null }, 100)).toBe(0.8);
  });
});

describe("new shapes", () => {
  it("cuts the right shape out of the picture", () => {
    const c = cropRect({ shape: "9:16", zoom: 100, x: 0.5, y: 0.5 }, wide);
    expect([c.w, c.h, c.x]).toEqual([607.5, 1080, 656.25]);
    const z = cropRect({ shape: "1:1", zoom: 200, x: 1, y: 1 }, wide);
    expect([z.w, z.h, z.x, z.y]).toEqual([540, 540, 1380, 540]);
    const tall = cropRect({ shape: "1:1", zoom: 100, x: 0.5, y: 0 }, { w: 1080, h: 1920 });
    expect([tall.w, tall.h, tall.y]).toEqual([1080, 1080, 0]);
  });
  it("fits the whole picture", () => {
    expect(fitRect({ height: 50 }, wide, { w: 1080, h: 1920 })).toEqual({ x: 0, y: (1920 - 607.5) / 2, w: 1080, h: 607.5 });
    expect(fitRect({ height: 0 }, { w: 1080, h: 1920 }, { w: 1080, h: 1080 })).toEqual({ x: (1080 - 607.5) / 2, y: 0, w: 607.5, h: 1080 });
  });
});

describe("saving again", () => {
  const hd = { width: 1920, height: 1080, fps: 30 };
  it("keeps small files small and good files good", () => {
    const film = keepBps({ ...hd, source: { ...hd, bps: 8_000_000 } });
    expect(film).toBeGreaterThanOrEqual(8_000_000);
    expect(film).toBeLessThan(12_000_000);
    const recording = keepBps({ ...hd, source: { ...hd, bps: 500_000 } });
    expect(recording).toBeLessThan(2_500_000);
    // A camera's 100 Mbit/s isn't needed for a copy.
    expect(keepBps({ ...hd, source: { ...hd, bps: 100_000_000 } })).toBeLessThan(12_000_000);
    expect(keepBps({ width: 160, height: 90, fps: 10 })).toBe(400_000);
  });
  it("writes hundredths", () => {
    expect(clock(12.4, 2)).toBe("0:12.40");
    expect(clock(59.996, 2)).toBe("1:00.00");
  });
});
