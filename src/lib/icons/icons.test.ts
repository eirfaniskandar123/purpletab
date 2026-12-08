import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ICON_DATA } from "@/lib/ui-theme/icon-data";
import { builtInIcons } from "../ui-theme/component-files";
import { buttonCode, iconCode, readIconFile, searchIcons, type IconFile } from "./library";
import { allPicks, pickedFile } from "./picks";
import { SPRITE_LIMIT } from "./sprite";
import { DEFAULT_MAKER, PRESETS, applyPreset, makerSvg, presetOf, squirclePath } from "./maker";
import { ICON_LIBRARY } from "./meta";

const file = JSON.parse(readFileSync(join(process.cwd(), "public", ICON_LIBRARY.file), "utf8")) as IconFile;
const icons = readIconFile(file);
const byName = (n: string) => icons.find((i) => i.name === n)!;
const names = (q: string, cat?: string) => searchIcons(icons, q, cat).map((i) => i.name);

describe("icon data", () => {
  it("matches meta.ts and has every icon once, with a safe name and only plain shapes", () => {
    expect(file.version).toBe(ICON_LIBRARY.version);
    expect(icons.length).toBe(ICON_LIBRARY.count);
    expect(file.categories).toEqual([...ICON_LIBRARY.categories]);
    expect(new Set(icons.map((i) => i.name)).size).toBe(icons.length);
    for (const i of icons) {
      expect(i.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      // Nothing but <path|circle|… attr="…" /> elements: no scripts, no event handlers, no text.
      expect(i.inner.replace(/<(path|circle|rect|line|polyline|polygon|ellipse)( [a-z][a-z0-9-]*="[^"<>]*")+ \/>/g, ""), i.name).toBe("");
      expect(i.categories.length, i.name).toBeGreaterThan(0);
    }
  });

  it("lives in its own folder, apart from the site's app icons", () => {
    expect(ICON_LIBRARY.file).toMatch(/^\/lucide\/lucide-\d+\.\d+\.\d+\.json$/);
    for (const f of ["icon-192.png", "icon-512.png", "maskable-512.png"]) expect(existsSync(join(process.cwd(), "public", "icons", f)), f).toBe(true);
    expect(existsSync(join(process.cwd(), "public", "lucide", "LICENSE.txt"))).toBe(true);
  });

  it("uses the same Lucide version as lucide-react", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "node_modules", "lucide-react", "package.json"), "utf8"));
    expect(ICON_LIBRARY.version).toBe(pkg.version);
  });

  it("has every icon the component library uses, by name or older name, with the same drawing", () => {
    for (const [name, inner] of Object.entries(ICON_DATA)) {
      const icon = icons.find((i) => i.name === name || i.aliases.includes(name));
      expect(icon, name).toBeTruthy();
      expect(icon!.inner, name).toBe(inner);
    }
  });
});

describe("search", () => {
  it("finds icons by name, older name, everyday word and tag", () => {
    expect(names("trash")[0]).toBe("trash");
    expect(names("trash-2")).toContain("trash");
    expect(names("delete").slice(0, 3)).toContain("trash");
    expect(names("edit").slice(0, 5)).toContain("pencil");
    expect(names("home")[0]).toBe("house");
    expect(names("cart")[0]).toBe("shopping-cart");
    expect(names("garbage")).toContain("trash");
  });

  it("needs every word to match, and filters by category", () => {
    expect(names("arrow up").every((n) => n.includes("arrow") || n.includes("up") || byName(n).tags.length)).toBe(true);
    expect(names("arrow up")).toContain("arrow-up");
    expect(names("zzzz-no-such-icon")).toEqual([]);
    const shopping = names("", "Shopping");
    expect(shopping).toContain("shopping-cart");
    expect(shopping.every((n) => byName(n).categories.includes("Shopping"))).toBe(true);
    expect(names("")).toHaveLength(icons.length);
  });
});

describe("code to copy", () => {
  const cart = byName("shopping-cart");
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
  const inner = byName("rocket").inner;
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

describe("the whole library as one file", () => {
  it("has every icon, and every name the components draw", () => {
    const names = builtInIcons();
    const text = pickedFile(allPicks(icons, names), icons);
    for (const name of [...icons.map((i) => i.name), ...names]) expect(text.includes(`id="ui-i-${name}"`), name).toBe(true);
    expect(text.length).toBeLessThan(SPRITE_LIMIT);
  });
});
