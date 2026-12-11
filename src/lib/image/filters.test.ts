import { describe, expect, it } from "vitest";
import { applyFilter, NO_FILTER, type PhotoFilter } from "./filters";
import { resolveMime } from "./pipeline";

const px = (...rgba: number[]) => new Uint8ClampedArray(rgba);
const run = (data: Uint8ClampedArray, f: Partial<PhotoFilter>, w = data.length / 4, h = 1) => {
  applyFilter(data, w, h, { ...NO_FILTER, ...f });
  return Array.from(data);
};

describe("photo filters", () => {
  it("leaves pixels alone with no filter", () => {
    expect(run(px(10, 120, 250, 255), {})).toEqual([10, 120, 250, 255]);
  });

  it("makes black and white with equal channels and keeps alpha", () => {
    const [r, g, b, a] = run(px(200, 40, 40, 128), { preset: "mono" });
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(a).toBe(128);
  });

  it("brightens, adds contrast and warms the right way", () => {
    expect(run(px(100, 100, 100, 255), { brightness: 50 })[0]).toBeGreaterThan(100);
    const [dark, , , , light] = run(px(80, 80, 80, 255, 180, 180, 180, 255), { contrast: 50 });
    expect(dark).toBeLessThan(80);
    expect(light).toBeGreaterThan(180);
    const [r, , b] = run(px(128, 128, 128, 255), { warmth: 100 });
    expect(r).toBeGreaterThan(128);
    expect(b).toBeLessThan(128);
  });

  it("drains colour at -100 saturation", () => {
    const [r, g, b] = run(px(220, 60, 30, 255), { saturation: -100 });
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(1);
  });

  it("darkens corners, not the middle, with a vignette", () => {
    const w = 9;
    const data = new Uint8ClampedArray(w * w * 4).fill(200);
    applyFilter(data, w, w, { ...NO_FILTER, vignette: 100 });
    const at = (x: number, y: number) => data[(y * w + x) * 4];
    expect(at(4, 4)).toBe(200);
    expect(at(0, 0)).toBeLessThan(120);
  });
});

describe("crop shapes", () => {
  it("saves a shaped JPG as PNG so the corners stay transparent", () => {
    expect(resolveMime({ format: "same", quality: 0.9, shape: "circle" }, "image/jpeg")).toBe("image/png");
    expect(resolveMime({ format: "same", quality: 0.9, shape: "rounded" }, "image/webp")).toBe("image/webp");
    expect(resolveMime({ format: "same", quality: 0.9 }, "image/jpeg")).toBe("image/jpeg");
  });
});
