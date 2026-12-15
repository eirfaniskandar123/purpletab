import { describe, expect, it } from "vitest";
import { STILL_IMAGES, STILL_PHOTOS, TOOLS } from "./registry";

/** Tools that take GIFs on purpose: each one is fine working from the first frame. The list tools say when a GIF moves. */
const GIF_OK = new Set(["convert-to-jpg", "convert-to-png", "convert-to-webp", "image-to-pdf", "collage", "gif-maker", "color-palette"]);

describe("file formats", () => {
  it("only the tools meant for it take GIFs", () => {
    const takeGif = TOOLS.filter((t) => t.accept?.includes("image/gif")).map((t) => t.slug);
    expect(takeGif.sort()).toEqual([...GIF_OK].sort());
  });

  it("the still lists are the usual lists without GIF", () => {
    expect(STILL_IMAGES).not.toContain("image/gif");
    expect(STILL_PHOTOS).not.toContain("image/gif");
    expect(STILL_IMAGES).toEqual(expect.arrayContaining(["image/jpeg", "image/png", "image/webp", "image/heic", "image/svg+xml"]));
  });

  it("Remove background takes photos, not GIFs or SVGs", () => {
    const accept = TOOLS.find((t) => t.slug === "remove-background")!.accept!;
    expect(accept).not.toContain("image/gif");
    expect(accept).not.toContain("image/svg+xml");
    expect(accept).toContain("image/jpeg");
  });
});
