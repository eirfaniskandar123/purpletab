import { describe, expect, it } from "vitest";
import { LIVE_TOOLS } from "./registry";
import { barSections, hasPage, itemsOf, moreSections, popularOf, SECTIONS, sectionOfHref } from "./sections";

describe("sections", () => {
  it("puts every live tool in exactly one section", () => {
    for (const t of LIVE_TOOLS) {
      const homes = SECTIONS.filter((s) => itemsOf(s).some((i) => i.live && !i.also && i.href === `/${t.slug}`));
      expect(homes.map((s) => s.id), t.slug).toHaveLength(1);
    }
  });

  it("follows the 3-tool rule for the bar, More and section pages", () => {
    expect(barSections().map((s) => s.id)).toEqual(["image", "pdf", "bootstrap", "design", "creator"]);
    expect(moreSections().map((s) => s.id)).toEqual(["data", "text", "file", "media", "research"]);
    expect(SECTIONS.filter(hasPage).map((s) => s.id)).toEqual(["image", "pdf", "bootstrap", "design", "creator", "data", "text", "file", "media", "research"]);
  });

  it("finds a tool's section by its address", () => {
    expect(sectionOfHref("/heic-to-jpg")?.id).toBe("image");
    expect(sectionOfHref("/image-to-pdf")?.id).toBe("pdf");
    expect(sectionOfHref("/merge-pdf")?.id).toBe("pdf");
    expect(sectionOfHref("/bootstrap")?.id).toBe("bootstrap");
    // Listed in Creator too, but its home stays in Text & code; and the other way round.
    expect(sectionOfHref("/qr-code-generator")?.id).toBe("text");
    expect(sectionOfHref("/link-cleaner")?.id).toBe("creator");
    expect(sectionOfHref("/creator-tools")?.id).toBe("creator");
  });

  it("lists a tool in a second section only if it lives in another one", () => {
    for (const s of SECTIONS)
      for (const i of itemsOf(s).filter((x) => x.also)) {
        expect(i.live, i.href).toBe(true);
        expect(sectionOfHref(i.href)?.id, i.href).not.toBe(s.id);
      }
  });

  it("names three popular tools that exist in each section", () => {
    for (const s of SECTIONS) expect(popularOf(s).length, s.id).toBe(3);
  });
});
