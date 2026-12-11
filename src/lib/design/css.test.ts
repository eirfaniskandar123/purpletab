import { wcagContrast } from "culori";
import { describe, expect, it } from "vitest";
import { contrastChecks, contrastRatio, fixContrast, type Gradient, gradientCss, gradientValue, shadowCss } from "./css";

describe("contrast", () => {
  it("gives the WCAG ratio, cut and not rounded up", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
    expect(contrastRatio("#777777", "#ffffff")).toBe(4.47); // 4.478..., which fails AA
  });

  it("checks AA, AAA and UI parts", () => {
    const pass = (fg: string) => contrastChecks(fg, "#ffffff").filter((c) => c.pass).map((c) => c.id);
    expect(pass("#767676")).toEqual(["aa", "aa-large", "aaa-large", "ui"]);
    expect(pass("#949494")).toEqual(["aa-large", "ui"]);
    expect(pass("#000000")).toHaveLength(5);
  });

  it("finds the closest colour that passes", () => {
    const fixed = fixContrast("#ff8a65", "#ffffff", 4.5)!;
    expect(wcagContrast(fixed, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast(fixed, "#ffffff")).toBeLessThan(4.7);
    // On a dark background it goes lighter instead.
    const light = fixContrast("#3355aa", "#111111", 4.5)!;
    expect(wcagContrast(light, "#111111")).toBeGreaterThanOrEqual(4.5);
    expect(fixContrast("#000000", "#ffffff", 4.5)).toBe("#000000");
    // Nothing reaches 21:1 against mid grey.
    expect(fixContrast("#808080", "#808080", 21)).toBeNull();
  });
});

describe("gradients", () => {
  const g: Gradient = {
    kind: "linear",
    angle: 90,
    shape: "circle",
    smooth: false,
    stops: [
      { id: 2, colour: "#ff0000", at: 100 },
      { id: 1, colour: "#0000ff", at: 0 },
    ],
  };

  it("writes each kind, with stops in order", () => {
    expect(gradientValue(g)).toBe("linear-gradient(90deg, #0000ff 0%, #ff0000 100%)");
    expect(gradientValue({ ...g, kind: "radial", shape: "ellipse" })).toBe("radial-gradient(ellipse, #0000ff 0%, #ff0000 100%)");
    expect(gradientValue({ ...g, kind: "conic", angle: 45 })).toBe("conic-gradient(from 45deg, #0000ff 0%, #ff0000 100%)");
  });

  it("adds an OKLab line after a plain fallback", () => {
    expect(gradientCss({ ...g, smooth: true })).toBe(
      "background: linear-gradient(90deg, #0000ff 0%, #ff0000 100%);\nbackground: linear-gradient(in oklab 90deg, #0000ff 0%, #ff0000 100%);",
    );
    expect(gradientValue({ ...g, kind: "conic", angle: 0, smooth: true })).toBe("conic-gradient(from 0deg in oklab, #0000ff 0%, #ff0000 100%)");
  });
});

describe("shadows", () => {
  it("writes layers with alpha colours", () => {
    expect(
      shadowCss([
        { id: 1, x: 0, y: 4, blur: 12, spread: -2, colour: "#000000", opacity: 15, inset: false },
        { id: 2, x: 0, y: 1, blur: 2, spread: 0, colour: "#112233", opacity: 8, inset: true },
      ]),
    ).toBe("box-shadow: 0 4px 12px -2px rgb(0 0 0 / 0.15),\n    inset 0 1px 2px 0 rgb(17 34 51 / 0.08);");
    expect(shadowCss([])).toBe("box-shadow: none;");
  });
});
