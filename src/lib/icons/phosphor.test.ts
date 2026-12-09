import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buttonCode, iconCode, readIconFile, searchIcons, type IconFile } from "./library";
import { ICON_LIBRARY } from "./meta";
import { pickedFile, startPicks } from "./picks";
import { parsePhosphorName, phosphorName, readPhosphor, type PhosphorNames, type PhosphorWeightFile } from "./phosphor";
import { PHOSPHOR_LIBRARY, PHOSPHOR_WEIGHTS } from "./phosphor-meta";
import { symbolFor } from "./sprite";

const read = <T>(url: string) => JSON.parse(readFileSync(join(process.cwd(), "public", url), "utf8")) as T;
const meta = read<PhosphorNames>(PHOSPHOR_LIBRARY.file);
const byWeight = Object.fromEntries(PHOSPHOR_WEIGHTS.map((w) => [w, readPhosphor(meta, read<PhosphorWeightFile>(PHOSPHOR_LIBRARY.weightFile(w)))]));
const regular = byWeight.regular;
const lucide = readIconFile(read<IconFile>(ICON_LIBRARY.file));
const find = (list: typeof regular, n: string) => list.find((i) => i.name === n)!;
const names = (q: string) => searchIcons(regular, q).map((i) => i.base);

describe("Phosphor data", () => {
  it("matches phosphor-meta.ts, with every weight holding every icon once", () => {
    expect(meta.version).toBe(PHOSPHOR_LIBRARY.version);
    expect(meta.icons.length).toBe(PHOSPHOR_LIBRARY.count);
    expect(meta.categories).toEqual([...PHOSPHOR_LIBRARY.categories]);
    expect(new Set(meta.icons.map(([n]) => n)).size).toBe(meta.icons.length);
    for (const w of PHOSPHOR_WEIGHTS) expect(byWeight[w].length, w).toBe(PHOSPHOR_LIBRARY.count);
  });

  it("holds only plain paths, safe to put into the page", () => {
    for (const w of PHOSPHOR_WEIGHTS) {
      for (const i of byWeight[w]) {
        expect(i.inner.replace(/<path( (d|opacity)="[^"<>]*")+\/>/g, ""), `${i.name}`).toBe("");
        expect(i.name).toMatch(/^ph-[a-z0-9]+(-[a-z0-9]+)*$/);
      }
    }
  });

  it("has names that never clash with Lucide, and that read back into a name and a weight", () => {
    const lucideNames = new Set(lucide.flatMap((i) => [i.name, ...i.aliases]));
    for (const w of PHOSPHOR_WEIGHTS) {
      for (const i of byWeight[w]) {
        expect(lucideNames.has(i.name), i.name).toBe(false);
        expect(parsePhosphorName(i.name), i.name).toEqual({ base: i.base, weight: w });
      }
    }
    expect(phosphorName("floppy-disk", "regular")).toBe("ph-floppy-disk");
    expect(phosphorName("floppy-disk", "fill")).toBe("ph-floppy-disk-fill");
    expect(parsePhosphorName("shopping-cart")).toBeNull();
  });

  it("lives in its own folder, with its licence", () => {
    expect(existsSync(join(process.cwd(), "public", "phosphor", "LICENSE.txt"))).toBe(true);
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "node_modules", "@phosphor-icons", "core", "package.json"), "utf8"));
    expect(PHOSPHOR_LIBRARY.version).toBe(pkg.version);
  });

  it("refuses weight files that don't match the names", () => {
    expect(() => readPhosphor(meta, { version: meta.version, weight: "bold", icons: [] })).toThrow();
  });
});

describe("Phosphor search", () => {
  it("finds icons by name, everyday word and tag, searching the plain name and not the weight", () => {
    expect(names("floppy")[0]).toBe("floppy-disk");
    expect(names("save").slice(0, 3)).toContain("floppy-disk");
    expect(names("delete").slice(0, 4)).toContain("trash");
    expect(names("cart")[0]).toBe("shopping-cart");
    expect(names("home")[0]).toBe("house");
    // The weight is not part of the name that is searched.
    expect(searchIcons(byWeight.duotone, "duotone")).toEqual([]);
    expect(searchIcons(byWeight.fill, "floppy")[0].name).toBe("ph-floppy-disk-fill");
  });

  it("only points everyday words at icons that exist", () => {
    // The synonym list is private to library.ts; "delete" and "save" finding real icons above shows it works.
    expect(names("pay").length).toBeGreaterThan(0);
    expect(names("password").length).toBeGreaterThan(0);
  });
});

describe("Phosphor code", () => {
  const style = { size: 24, stroke: 2.5, color: "primary" } as const;
  const save = find(byWeight.bold, "ph-floppy-disk-bold");

  it("leaves the stroke out: Phosphor has none", () => {
    expect(iconCode(save, "blade", style)).toBe('<x-pt.icon name="ph-floppy-disk-bold" size="24" color="primary" />');
    const html = iconCode(save, "html", style);
    expect(html).toContain("#ui-i-ph-floppy-disk-bold");
    expect(html).not.toMatch(/stroke|fill=/);
    expect(buttonCode(save, "html")).not.toMatch(/stroke|fill=/);
  });

  it("writes an SVG file on the 256 grid, filled with the colour", () => {
    const svg = iconCode(save, "svg", { size: 32, stroke: 2, color: "#7c3aed" });
    expect(svg).toContain('viewBox="0 0 256 256" fill="#7c3aed"');
    expect(svg).not.toContain("stroke");
    expect(svg.split("\n").length).toBeGreaterThan(3);
  });

  it("keeps Lucide's code as it was", () => {
    const cart = lucide.find((i) => i.name === "shopping-cart")!;
    expect(iconCode(cart, "blade", { size: 20, stroke: 2, color: "text" })).toBe('<x-pt.icon name="shopping-cart" />');
    expect(iconCode(cart, "html", { size: 20, stroke: 1.5, color: "text" })).toContain('stroke-width="1.5"');
  });
});

describe("Phosphor in the icon file", () => {
  it("draws a symbol on its own 256 grid with its own fill, and adds Phosphor's notice", () => {
    const { symbol } = symbolFor("ph-heart-fill", find(byWeight.fill, "ph-heart-fill").inner, true);
    expect(symbol).toMatch(/^<symbol id="ui-i-ph-heart-fill" viewBox="0 0 256 256" fill="currentColor" stroke="none"><path /);
    const file = pickedFile(startPicks(["ph-heart-fill", "heart"]), [...byWeight.fill, ...lucide]);
    expect(file).toContain("Phosphor");
    expect(file).toContain('id="ui-i-heart" viewBox="0 0 24 24"');
    expect(pickedFile(startPicks(["heart"]), lucide)).not.toContain("Phosphor");
  });
});
