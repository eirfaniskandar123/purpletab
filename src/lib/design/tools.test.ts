import { describe, expect, it } from "vitest";
import { blobShape, EFFECT_START, effectCss, type EffectId, readable } from "./effects";
import { backgroundCss, meshSpots, meshStyle, PATTERNS, patternStyle, pictureSvg, tile, tileSvg } from "./patterns";
import { fluidSize, scaleCode, scaleNotes, type ScaleSettings, sizeAt, sizeName, typeScale } from "./type-scale";
import { colourName, gap, mainColours, mixedUp, simulateHex, standOut, visionMatrix } from "./vision";

describe("CSS effects", () => {
  it("makes balanced CSS with no gaps in it", () => {
    for (const id of Object.keys(EFFECT_START) as EffectId[]) {
      const css = effectCss(id, EFFECT_START[id] as never);
      expect(css.startsWith(id === "soft" ? "/*" : `.${id} {`), id).toBe(true);
      expect(css.split("{").length, id).toBe(css.split("}").length);
      expect(css, id).not.toMatch(/undefined|NaN/);
    }
  });
  it("stops every animation for people who ask for less motion", () => {
    for (const id of ["glow", "loading", "blob", "lift"] as const) expect(effectCss(id, EFFECT_START[id] as never), id).toContain("prefers-reduced-motion");
    expect(effectCss("glow", { ...EFFECT_START.glow, pulse: false })).not.toContain("animation");
  });
  it("picks button text that can be read", () => {
    expect(readable("#ffe066")).toBe("#0f1115");
    expect(readable("#1e3a8a")).toBe("#ffffff");
  });
  it("makes blobs from eight corners between 30% and 70%", () => {
    expect(blobShape(() => 0)).toBe("30% 30% 30% 30% / 30% 30% 30% 30%");
    expect(blobShape(() => 1)).toBe("70% 70% 70% 70% / 70% 70% 70% 70%");
  });
});

describe("patterns", () => {
  const look = { bg: "#f4f1ea", fg: "#d6653a", size: 34, weight: 3, strength: 100 };
  it("draws every pattern as a small tile in the chosen colour", () => {
    expect(PATTERNS).toHaveLength(12);
    for (const { id } of PATTERNS) {
      const t = tile(id, look);
      expect(t.body, id).toContain("#d6653a");
      expect(t.body, id).not.toMatch(/"C"|NaN|undefined/);
      expect(t.w, id).toBeGreaterThan(0);
      expect(t.h, id).toBeGreaterThan(0);
    }
  });
  it("leaves the background out of the tile unless asked", () => {
    const t = tile("dots", look);
    expect(tileSvg(t)).not.toContain("#f4f1ea");
    expect(tileSvg(t, look.bg)).toContain("#f4f1ea");
    expect(pictureSvg(t, look.bg, 1920, 1080)).toContain('width="1920"');
  });
  it("escapes the SVG inside the CSS", () => {
    const url = patternStyle("dots", look).backgroundImage.slice(5, -2);
    expect(url).not.toMatch(/["<>#]/);
    expect(decodeURIComponent(url.slice(url.indexOf(",") + 1))).toContain("fill='#d6653a'");
  });
  it("fades the pattern with its strength", () => expect(tile("dots", { ...look, strength: 40 }).body).toContain('opacity="0.4"'));
  it("blends soft colours from fixed places", () => {
    const at = meshSpots(2, () => 0.5);
    expect(at).toEqual([[50, 50], [50, 50]]);
    const css = backgroundCss(meshStyle({ bg: "#ffffff", colours: ["#ff0000", "#0000ff"], spread: 60, at }));
    expect(css).toContain("radial-gradient(circle at 50% 50%, #ff0000 0%, rgb(255 0 0 / 0) 60%)");
    expect(css).toMatch(/;\n}$/);
  });
});

describe("type scale", () => {
  const s: ScaleSettings = { fluid: true, from: 360, to: 1240, small: { base: 16, ratio: 1.2 }, large: { base: 18, ratio: 1.25 }, up: 6, down: 2 };
  it("names sizes the way Tailwind does", () => expect([-2, -1, 0, 1, 2, 3, 6].map(sizeName)).toEqual(["xs", "sm", "base", "lg", "xl", "2xl", "5xl"]));
  it("grows in a straight line between the two widths", () => {
    const [base] = typeScale(s).filter((z) => z.name === "base");
    expect(base.css).toBe("clamp(1rem, 0.949rem + 0.227vw, 1.125rem)");
    expect(sizeAt(base, 360, s)).toBe(16);
    expect(sizeAt(base, 1240, s)).toBe(18);
    expect(sizeAt(base, 800, s)).toBeCloseTo(17);
    expect(sizeAt(base, 100, s)).toBe(16);
  });
  it("agrees with what the browser works out from the clamp", () => {
    for (const z of typeScale(s)) {
      const [lo, rem, vw, hi] = z.css.match(/-?[\d.]+/g)!.map(Number);
      for (const w of [360, 700, 1240]) expect(Math.max(lo * 16, Math.min(hi * 16, rem * 16 + (vw * w) / 100)), `${z.name} at ${w}`).toBeCloseTo(sizeAt(z, w, s), 0);
    }
  });
  it("uses plain rem when sizes are fixed", () => {
    expect(typeScale({ ...s, fluid: false }).every((z) => /^[\d.]+rem$/.test(z.css))).toBe(true);
    expect(fluidSize(16, 16, 360, 1240)).toBe("1rem");
  });
  it("writes CSS, Tailwind and Sass", () => {
    const z = typeScale(s);
    expect(scaleCode(z, "css")).toMatch(/^:root \{\n {2}--text-xs: /);
    expect(scaleCode(z, "tailwind")).toMatch(/^@theme \{/);
    expect(scaleCode(z, "sass").split("\n")).toHaveLength(9);
  });
  it("warns about tiny text and wild growth", () => {
    expect(scaleNotes(typeScale({ ...s, down: 3 }))[0]).toMatch(/hard to read/);
    expect(scaleNotes(typeScale({ ...s, large: { base: 18, ratio: 1.618 } })).join()).toMatch(/zooming/);
    expect(scaleNotes(typeScale({ ...s, up: 4, down: 1 }))).toEqual([]);
  });
});

describe("colour blindness", () => {
  const green = visionMatrix("deutan", 1);
  it("changes nothing at strength 0, and never changes grey", () => {
    expect(simulateHex("#2e9e4f", visionMatrix("deutan", 0))).toBe("#2e9e4f");
    for (const id of ["deutan", "protan", "tritan", "mono"] as const) expect(gap(simulateHex("#808080", visionMatrix(id, 1)), "#808080"), id).toBeLessThan(1);
  });
  it("turns everything grey with no colour", () => {
    const [, r, g, b] = /#(..)(..)(..)/.exec(simulateHex("#d9452f", visionMatrix("mono", 1)))!;
    expect(r === g && g === b).toBe(true);
  });
  it("finds red and green, not blue and yellow, for green-weak eyes", () => {
    const l = mixedUp(["#2e9e4f", "#d9452f", "#3f6fd8"], green);
    expect(l.map((p) => [p.i, p.j])).toEqual([[0, 1]]);
    expect(mixedUp(["#f5c400", "#1d4ed8"], green)).toEqual([]);
  });
  it("leaves out pairs that look alike to everyone", () => expect(mixedUp(["#2e9e4f", "#2f9f50"], green)).toEqual([]));
  it("fixes a pair with a lighter or darker version", () => {
    const all = ["#2e9e4f", "#d9452f", "#3f6fd8"];
    const f = standOut(all, 1, green)!;
    expect(mixedUp([all[0], f.hex, all[2]], green)).toEqual([]);
    expect(colourName(f.hex)).toMatch(/Red|Brown|Pink/);
  });
  it("names colours", () => expect(["#2e9e4f", "#d9452f", "#3f6fd8", "#ffffff", "#111111", "#f5c400"].map(colourName)).toEqual(["Green", "Red", "Blue", "White", "Black", "Yellow"]));
  it("finds a picture's main colours and skips see-through pixels", () => {
    const px = (c: number[], n: number) => Array.from({ length: n }, () => c).flat();
    expect(mainColours(new Uint8ClampedArray([...px([255, 255, 255, 255], 60), ...px([200, 30, 30, 255], 30), ...px([0, 0, 255, 0], 50)]))).toEqual(["#ffffff", "#c81e1e"]);
  });
});
