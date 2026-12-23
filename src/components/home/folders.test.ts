import { describe, expect, it } from "vitest";
import { openWith } from "@/tools/open-with";
import { LIVE_TOOLS } from "@/tools/registry";
import { FOLDERS, folderFor, toolsInFolder } from "./folders";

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
