import { describe, expect, it } from "vitest";
import { openWith } from "@/tools/open-with";
import { LIVE_TOOLS } from "@/tools/registry";
import { FOLDERS, folderFor, folderForTypes, KIND, SHADES, toolsInFolder } from "./folders";
import { papersOf, spots } from "./loose";

const forFile = (name: string, type = "") => {
  const { tools } = openWith([new File(["x"], name, { type })]);
  const at = folderFor(tools);
  return [FOLDERS[at]?.id, toolsInFolder(at, tools)[0]?.name];
};

describe("the homepage's folders", () => {
  it("lead to every live tool's section, with short lines and real tools", () => {
    const pages = new Set([...LIVE_TOOLS.map((t) => `/${t.slug}`), ...FOLDERS.map((f) => f.href)]);
    expect(new Set(FOLDERS.map((f) => f.id)).size).toBe(FOLDERS.length);
    for (const f of FOLDERS) {
      expect(f.line.length, f.name).toBeLessThanOrEqual(60);
      expect(f.count, f.name).toBeGreaterThanOrEqual(f.top.length);
      for (const t of f.top) expect(pages.has(t.href), t.href).toBe(true);
    }
  });

  it("open for the kind of file", () => {
    expect(forFile("sales.xlsx")[0]).toBe("data");
    expect(forFile("letter.pdf", "application/pdf")).toEqual(["pdf", "Compress PDF"]);
    expect(forFile("photo.jpg", "image/jpeg")).toEqual(["image", "Compress image"]);
    expect(forFile("clip.mp4", "video/mp4")).toEqual(["media", "Compress video"]);
    expect(forFile("note.txt", "text/plain")[0]).toBe("text");
    expect(forFile("disk.bin")[0]).toBe("file");
  });
});

describe("the folders' colours", () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  it("are different, and dark text is easy to read on all of them", () => {
    expect(new Set(FOLDERS.map((f) => SHADES[f.id][0])).size).toBe(FOLDERS.length);
    for (const f of FOLDERS) for (const c of SHADES[f.id]) expect((light(c) + 0.05) / (light("#0f1115") + 0.05), `${f.name} ${c}`).toBeGreaterThan(4.5);
  });
});

describe("the loose papers", () => {
  it("are four for each folder, and none of them behind the open sheet", () => {
    for (const f of [undefined, ...FOLDERS.map((x) => x.id)]) {
      expect(new Set(papersOf(f)).size, f).toBe(4);
    }
    for (const f of FOLDERS) expect(KIND[f.id], f.id).toMatch(/^#/);
    for (let i = 0; i < FOLDERS.length; i++) {
      const center = 0.095 + i * 0.081;
      const at = spots(center);
      expect(at).toHaveLength(4);
      for (const x of at) expect(Math.abs(x - center)).toBeGreaterThan(0.15);
    }
  });

  it("know the folder from the type of files that are still held", () => {
    const id = (...types: string[]) => FOLDERS[folderForTypes(types)]?.id;
    expect(id("application/pdf")).toBe("pdf");
    expect(id("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")).toBe("data");
    expect(id("image/png", "image/jpeg")).toBe("image");
    expect(id("video/mp4")).toBe("media");
    expect(id("")).toBeUndefined();
    expect(id()).toBeUndefined();
  });
});
