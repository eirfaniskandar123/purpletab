import { describe, expect, it } from "vitest";
import { beforeMore, countFor, graphemes, hashtags, keepBlankLines, moveTagsToEnd, PLATFORMS, removeRepeatTags, removeTags, words } from "./caption";

const ig = PLATFORMS.find((p) => p.id === "instagram")!;
const x = PLATFORMS.find((p) => p.id === "x")!;

describe("caption counts", () => {
  it("counts what people see: an emoji with a skin tone or a flag is one", () => {
    expect(graphemes("hi 👋🏽 🇲🇾").length).toBe(6);
    expect(countFor("hi 👋🏽 🇲🇾", ig)).toBe(6);
  });

  it("counts like X: emoji as 2, every link as 23", () => {
    expect(countFor("ok 👍", x)).toBe(5);
    expect(countFor("see https://example.com/a/very/long/path?x=1 now", x)).toBe(4 + 23 + 4);
    expect(countFor("你好", x)).toBe(4);
  });

  it("counts words and finds hashtags in any language", () => {
    expect(words("  one two\nthree ")).toBe(3);
    expect(hashtags("Hi #café and #2026_goals, #日本")).toEqual(["#café", "#2026_goals", "#日本"]);
  });
});

describe("hashtag tidying", () => {
  const cap = "Bake day #baking #Bread\n\nSave it #baking";
  it("removes repeats, whatever their case", () => {
    expect(removeRepeatTags(cap)).toBe("Bake day #baking #Bread\n\nSave it");
    expect(removeRepeatTags("#a #A #b")).toBe("#a #b");
  });
  it("moves every hashtag to the end", () => {
    expect(moveTagsToEnd(cap)).toBe("Bake day\n\nSave it\n\n#baking #Bread #baking");
    expect(moveTagsToEnd("no tags")).toBe("no tags");
  });
  it("removes them all", () => {
    expect(removeTags(cap)).toBe("Bake day\n\nSave it");
  });
});

describe("pasting and previews", () => {
  it("puts an invisible character on blank lines", () => {
    expect(keepBlankLines("a\n\nb\n \nc")).toBe("a\n⠀\nb\n⠀\nc");
    expect(keepBlankLines("a\r\n\r\nb")).toBe("a\n⠀\nb");
  });
  it("cuts the preview at a word", () => {
    expect(beforeMore("short", 10)).toEqual({ shown: "short", cut: false });
    expect(beforeMore("the quick brown fox jumps", 12)).toEqual({ shown: "the quick", cut: true });
  });
});
