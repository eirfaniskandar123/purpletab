import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ICON_DATA } from "@/lib/ui-theme/icon-data";
import { LEGACY_NAMES } from "./legacy-names";
import { buttonCode, iconCode, searchIcons } from "./library";
import { builtInIcons } from "../ui-theme/component-files";
import { findIcon, libraryIcons, openFile, pickedFile, startPicks } from "./picks";
import { parsePhosphorName, phosphorName, readPhosphor, type PhosphorNames, type PhosphorWeightFile } from "./phosphor";
import { PHOSPHOR_LIBRARY, PHOSPHOR_WEIGHTS } from "./phosphor-meta";
import { SPRITE_LIMIT, spriteFile, symbolFor } from "./sprite";

const read = <T>(url: string) => JSON.parse(readFileSync(join(process.cwd(), "public", url), "utf8")) as T;
const meta = read<PhosphorNames>(PHOSPHOR_LIBRARY.file);
const byWeight = Object.fromEntries(PHOSPHOR_WEIGHTS.map((w) => [w, readPhosphor(meta, read<PhosphorWeightFile>(PHOSPHOR_LIBRARY.weightFile(w)))]));
const regular = byWeight.regular;
const find = (list: typeof regular, n: string) => list.find((i) => i.name === n)!;
const names = (q: string) => searchIcons(regular, q).map((i) => i.base);
const bases = new Set(meta.icons.map(([n]) => n));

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
        expect(i.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      }
    }
  });

  it("has names that read back into a name and a weight, and no two icons with one name", () => {
    const all = PHOSPHOR_WEIGHTS.flatMap((w) => byWeight[w]);
    expect(new Set(all.map((i) => i.name)).size).toBe(all.length);
    for (const w of PHOSPHOR_WEIGHTS) {
      for (const i of byWeight[w]) expect(parsePhosphorName(i.name), i.name).toEqual({ base: i.base, weight: w });
    }
    expect(phosphorName("floppy-disk", "regular")).toBe("floppy-disk");
    expect(phosphorName("floppy-disk", "fill")).toBe("floppy-disk-fill");
    expect(parsePhosphorName("Not A Name")).toBeNull();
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

describe("older Lucide names", () => {
  it("point at icons that exist, and never at the name of a different icon", () => {
    for (const [lucide, phosphor] of Object.entries(LEGACY_NAMES)) {
      expect(bases.has(phosphor), `${lucide} → ${phosphor}`).toBe(true);
      // An older name that is also a Phosphor icon would answer for two drawings.
      expect(bases.has(lucide) && lucide !== phosphor, lucide).toBe(false);
    }
  });

  it("cover every icon the component library draws: by Phosphor's name or an older name", () => {
    for (const name of Object.keys(ICON_DATA)) {
      const icon = findIcon(regular, name);
      expect(icon, name).toBeTruthy();
      expect(icon!.name).toBe(name);
      expect(icon!.inner).toBe(ICON_DATA[name]);
    }
  });

  /** Every name the export has to answer to. */
  const needed = [...builtInIcons(), ...Object.keys(LEGACY_NAMES)];
  const symbol = (text: string, id: string) => new RegExp(`<symbol id="ui-i-${id}"[^>]*>(.*?)</symbol>`).exec(text)?.[1];
  const drawing = (list: typeof regular, n: string) => find(list, n).inner.replaceAll(" />", "/>");

  it("make one file of every icon, and every name the components draw", () => {
    const text = spriteFile(libraryIcons(regular, regular, needed));
    for (const name of [...regular.map((i) => i.name), ...needed]) expect(text.includes(`id="ui-i-${name}"`), name).toBe(true);
    expect(text.length).toBeLessThan(SPRITE_LIMIT);
  });

  it("make one file of several weights, each icon under its own name", () => {
    const text = spriteFile(libraryIcons([...regular, ...byWeight.fill], regular, needed));
    expect(symbol(text, "heart")).toBe(drawing(regular, "heart"));
    expect(symbol(text, "heart-fill")).toBe(drawing(byWeight.fill, "heart-fill"));
    expect(symbol(text, "heart-bold")).toBeUndefined();
  });

  it("keep the components' names regular when regular isn't chosen", () => {
    const text = spriteFile(libraryIcons(byWeight.fill, regular, needed));
    expect(symbol(text, "heart-fill")).toBe(drawing(byWeight.fill, "heart-fill"));
    for (const n of needed) expect(symbol(text, n), n).toBe(drawing(regular, findIcon(regular, n)!.name));
    expect(symbol(text, "trash-2")).toBe(drawing(regular, "trash"));
    // Only those: not the whole regular weight as well.
    expect(text.match(/<symbol /g)!.length).toBeLessThan(byWeight.fill.length + needed.length + 1);
  });

  it("make a file of all six weights that opens again", () => {
    const icons = libraryIcons(PHOSPHOR_WEIGHTS.flatMap((w) => byWeight[w]), regular, needed);
    expect(new Set(icons.map((i) => i.name)).size).toBe(icons.length);
    const text = spriteFile(icons);
    expect(Buffer.byteLength(text)).toBeLessThan(SPRITE_LIMIT);
    expect(openFile(text)!.names).toEqual(icons.map((i) => i.name));
  });

  it("are found by search in every weight, and written to the icon file only for regular", () => {
    expect(find(regular, "trash").aliases).toContain("trash-2");
    expect(find(byWeight.bold, "trash-bold").aliases).toEqual([]);
    expect(searchIcons(byWeight.bold, "trash-2").map((i) => i.name)).toContain("trash-bold");
    expect(findIcon(regular, "trash-2")!.name).toBe("trash");
    const file = pickedFile(startPicks(["trash-2", "heart-fill"]), [...regular, ...byWeight.fill]);
    expect(file).toContain('id="ui-i-trash-2" viewBox="0 0 256 256"');
    expect(file).toContain('id="ui-i-heart-fill"');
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
    expect(searchIcons(byWeight.fill, "floppy")[0].name).toBe("floppy-disk-fill");
  });

  it("finds the Lucide name people still type", () => {
    expect(names("trash-2")[0]).toBe("trash");
    expect(names("chevron-down")[0]).toBe("caret-down");
    expect(names("settings")[0]).toBe("gear");
    expect(names("pay").length).toBeGreaterThan(0);
    expect(names("password").length).toBeGreaterThan(0);
  });
});

describe("Phosphor code", () => {
  const style = { size: 24, color: "primary" } as const;
  const save = find(byWeight.bold, "floppy-disk-bold");

  it("writes no stroke or fill on the <svg>: the icon file's symbol has its own", () => {
    expect(iconCode(save, "blade", style)).toBe('<x-pt.icon name="floppy-disk-bold" size="24" color="primary" />');
    const html = iconCode(save, "html", style);
    expect(html).toContain("#ui-i-floppy-disk-bold");
    expect(html).not.toMatch(/stroke|fill=/);
    expect(buttonCode(save, "html")).not.toMatch(/stroke|fill=/);
  });

  it("writes an SVG file on the 256 grid, filled with the colour", () => {
    const svg = iconCode(save, "svg", { size: 32, color: "#7c3aed" });
    expect(svg).toContain('viewBox="0 0 256 256" fill="#7c3aed"');
    expect(svg).not.toContain("stroke");
    expect(svg.split("\n").length).toBeGreaterThan(3);
  });
});

describe("Phosphor in the icon file", () => {
  it("draws a symbol on its own 256 grid with its own fill, and adds Phosphor's notice", () => {
    const { symbol } = symbolFor("heart-fill", find(byWeight.fill, "heart-fill").inner, true);
    expect(symbol).toMatch(/^<symbol id="ui-i-heart-fill" viewBox="0 0 256 256" fill="currentColor" stroke="none"><path /);
    const file = pickedFile(startPicks(["heart-fill"]), byWeight.fill);
    expect(file).toContain("Phosphor");
    expect(file).not.toContain("Lucide");
  });
});
