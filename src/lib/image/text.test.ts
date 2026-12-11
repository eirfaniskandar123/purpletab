import { describe, expect, it } from "vitest";
import { wrapLines } from "./text";

const measure = (s: string) => s.length * 10; // every letter 10 px wide

describe("text on image", () => {
  it("wraps words to fit the width", () => {
    expect(wrapLines("when the code works first time", 120, measure)).toEqual(["when the", "code works", "first time"]);
  });

  it("keeps typed line breaks and drops a trailing empty line", () => {
    expect(wrapLines("top\n\nbottom\n", 500, measure)).toEqual(["top", "", "bottom"]);
  });

  it("puts a word that is too long on its own line", () => {
    expect(wrapLines("a supercalifragilistic b", 100, measure)).toEqual(["a", "supercalifragilistic", "b"]);
  });
});
