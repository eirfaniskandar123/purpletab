import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buttonCode, iconCode, type Icon } from "./library";
import { DEFAULT_MAKER, PRESETS, applyPreset, makerSvg, presetOf, squirclePath } from "./maker";

describe("the site's app icons", () => {
  it("live in their own folder", () => {
    for (const f of ["icon-192.png", "icon-512.png", "maskable-512.png"]) expect(existsSync(join(process.cwd(), "public", "icons", f)), f).toBe(true);
  });
});

/** An icon drawn on a 24 grid with a stroke, the way icon files of your own can be. */
const lined: Icon = { name: "shopping-cart", inner: '<path d="M2 2h3l2 12h12" />', tags: [], categories: [], aliases: [] };

describe("code to copy", () => {
  const cart = lined;
  it("HTML points at the icon file, with a size other than 20px in a style that beats the class", () => {
    const html = iconCode(cart, "html", { size: 20, stroke: 2, color: "text" });
    expect(html).toMatch(/^<svg class="ui-icon" fill="none" stroke="currentColor" stroke-width="2"/);
    expect(html).toContain('<use href="/ui-icons.min.svg#ui-i-shopping-cart"></use>');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("style=");
    const big = iconCode(cart, "html", { size: 37, stroke: 1.75, color: "primary" });
    expect(big).toContain('class="ui-icon ui-text-primary" style="width: 37px; height: 37px"');
    expect(big).toContain('stroke-width="1.75"');
    expect(iconCode(cart, "html", { size: 20, stroke: 2, color: "#6d28d9" })).toContain('class="ui-icon" style="color: #6d28d9"');
  });

  it("Blade only says what differs from the default, all as props", () => {
    expect(iconCode(cart, "blade", { size: 20, stroke: 2, color: "text" })).toBe('<x-pt.icon name="shopping-cart" />');
    expect(iconCode(cart, "blade", { size: 24, stroke: 2.5, color: "primary" })).toBe('<x-pt.icon name="shopping-cart" size="24" stroke="2.5" color="primary" />');
    expect(iconCode(cart, "blade", { size: 37, stroke: 2, color: "#6d28d9" })).toBe('<x-pt.icon name="shopping-cart" size="37" color="#6d28d9" />');
  });

  it("the SVG file holds the drawing itself", () => {
    const svg = iconCode(cart, "svg", { size: 24, stroke: 2, color: "text" });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="24" height="24" viewBox="0 0 24 24"/);
    expect(svg).not.toContain("<use");
    expect(iconCode(cart, "svg", { size: 24, stroke: 2, color: "#6d28d9" })).toContain('stroke="#6d28d9"');
  });

  it("buttons: Blade uses x-pt.button, HTML the ui- classes", () => {
    expect(buttonCode(cart, "blade")).toContain('<x-pt.button icon="shopping-cart" label="Open cart" />');
    expect(buttonCode(cart, "html")).toContain('class="ui-btn ui-btn-icon" aria-label="Open cart"');
  });
});

describe("icon maker", () => {
  const inner = '<path d="M24,32H232" />';
  it("draws the shape, the gradient and the icon in one SVG", () => {
    const svg = makerSvg(DEFAULT_MAKER, inner, 512, { forFile: true });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="512" height="512" viewBox="0 0 512 512">/);
    expect(svg).toContain("<linearGradient");
    expect(svg).toContain(`stop-color="${DEFAULT_MAKER.bg1}"`);
    expect(svg).toContain(inner);
    expect(svg).not.toContain("aria-hidden");
    expect(new DOMParserLike(svg).ok).toBe(true);
  });

  it("presets set the look, and a changed setting is no preset", () => {
    const feature = applyPreset(DEFAULT_MAKER, "feature");
    expect(presetOf(feature)).toBe("feature");
    expect(feature.shape).toBe(PRESETS.feature.shape);
    expect(presetOf({ ...feature, scale: 61 })).toBeNull();
    const plain = makerSvg(applyPreset(DEFAULT_MAKER, "plain"), inner, 64);
    expect(plain).not.toMatch(/<(circle|rect|path) [^>]*fill="#/); // no background shape
  });

  it("only #rrggbb colours reach the markup", () => {
    const svg = makerSvg({ ...DEFAULT_MAKER, bg1: '"/><script>alert(1)</script>', fg: "red" }, inner, 64);
    expect(svg).not.toContain("<script");
    expect(svg).not.toContain("red");
  });

  it("draws a Phosphor icon filled in the icon colour, with no stroke, and a changed weight is no preset", () => {
    const svg = makerSvg({ ...DEFAULT_MAKER, fg: "#ffffff" }, inner, 64);
    expect(svg).toContain('viewBox="0 0 256 256" fill="#ffffff">');
    expect(svg).not.toContain("stroke");
    expect(presetOf(DEFAULT_MAKER)).toBe("app");
    expect(presetOf({ ...DEFAULT_MAKER, weight: "thin" })).toBeNull();
  });

  it("the squircle stays inside its box", () => {
    const nums = squirclePath(100)
      .match(/[\d.]+/g)!
      .map(Number);
    expect(Math.min(...nums)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...nums)).toBeLessThanOrEqual(100);
  });
});

/** Balanced tags: a light check that the SVG is well formed. */
class DOMParserLike {
  ok: boolean;
  constructor(xml: string) {
    const stack: string[] = [];
    let ok = true;
    for (const m of xml.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
      if (m[3]) continue;
      if (m[1]) ok = ok && stack.pop() === m[2];
      else stack.push(m[2]);
    }
    this.ok = ok && stack.length === 0;
  }
}
