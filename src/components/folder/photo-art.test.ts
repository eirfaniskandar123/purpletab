import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { liveItemsOf, sectionById } from "@/tools/sections";

describe("the Image folder", () => {
  it("has a picture for each of its tools, and none for a tool that isn't there", () => {
    // Tests can't load JSX here, so the names are read from the file.
    const source = readFileSync("src/components/folder/photo-art.tsx", "utf8").split("export const PHOTO_ART")[1];
    const drawn = [...source.matchAll(/^ {2}"?([a-z][a-z-]*)"?: /gm)].map((m) => m[1]);
    expect(drawn.sort()).toEqual(liveItemsOf(sectionById("image")!).map((i) => i.href.slice(1)).sort());
  });
});
