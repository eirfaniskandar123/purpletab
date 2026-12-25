import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { liveItemsOf, sectionById } from "@/tools/sections";

const DIR = "src/components/folder/art/";

describe("the pictures in the folders", () => {
  it("has one for each tool, and none for a tool that isn't there", () => {
    // Tests can't load JSX here, so the names are read from the files.
    const drawn = readdirSync(DIR)
      .filter((f) => f.endsWith(".tsx"))
      .flatMap((f) => [...(readFileSync(DIR + f, "utf8").split(/export const [A-Z]+_ART[^\n]*/)[1] ?? "").matchAll(/^ {2}"?([a-z][a-z0-9-]*)"?: /gm)].map((m) => m[1]));
    const tools = (["image", "pdf"] as const).flatMap((id) => liveItemsOf(sectionById(id)!).map((i) => i.href.slice(1)));
    expect(drawn.sort()).toEqual([...new Set(tools)].sort());
  });
});
