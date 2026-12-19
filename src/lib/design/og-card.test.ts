import { describe, expect, it } from "vitest";
import { breakLines, type Card, cardNotes, cardTags, fitTitle, siteName } from "./og-card";

/** Every letter is as wide as half the size. */
const at = (size: number) => (t: string) => [...t].length * size * 0.5;
const ten = (t: string) => [...t].length * 10;

const CARD: Card = { layout: "text", title: "A title", small: "", site: "example.com", description: "", fill: "plain", bg: "#12372a", bg2: "#1f7a45", ink: "#ffffff", accent: "#ffd166", size: 100 };

describe("link preview", () => {
  it("breaks at spaces, inside very long words, and between Chinese characters", () => {
    expect(breakLines("one two three", 70, ten)).toEqual(["one two", "three"]);
    expect(breakLines("abcdefghij", 40, ten)).toEqual(["abcd", "efgh", "ij"]);
    expect(breakLines("你好世界今天", 40, ten)).toEqual(["你好世界", "今天"]);
    expect(breakLines("  ", 40, ten)).toEqual([]);
  });
  it("uses the largest size that fits, with lines of about the same length", () => {
    const short = fitTitle("Hello", 1000, 3, 96, at);
    expect(short).toEqual({ size: 96, lines: ["Hello"], cut: false });
    const long = fitTitle("How we cut our delivery time in half", 1056, 3, 96, at);
    expect(long.size).toBe(96);
    expect(long.lines).toEqual(["How we cut our", "delivery time in half"]);
  });
  it("shrinks for a long word instead of cutting it", () => {
    const f = fitTitle("Antidisestablishmentarianism", 1056, 3, 96, at);
    expect(f.lines).toEqual(["Antidisestablishmentarianism"]);
    expect(f.size).toBeLessThan(96);
  });
  it("ends with … when nothing fits", () => {
    const f = fitTitle("word ".repeat(200), 600, 3, 96, at);
    expect(f.cut).toBe(true);
    expect(f.lines).toHaveLength(3);
    expect(f.lines[2].endsWith("…")).toBe(true);
    expect(cardNotes(CARD, f).join()).toMatch(/cut off/);
  });
  it("keeps quotes and tags in the title from breaking out of the code", () => {
    const tags = cardTags({ ...CARD, title: `5" <b>bold</b> & more`, site: "https://example.com/" }, "link-preview.png");
    expect(tags).toContain(`content="5&quot; &lt;b&gt;bold&lt;/b&gt; &amp; more"`);
    expect(tags).toContain(`content="https://example.com/link-preview.png"`);
    expect(tags).not.toContain("og:description");
  });
  it("warns when the title can't be read", () => {
    const fine = { size: 90, lines: ["A"], cut: false };
    expect(cardNotes(CARD, fine)).toEqual([]);
    expect(cardNotes({ ...CARD, ink: "#1f7a45" }, fine)[0]).toMatch(/hard to read/);
    expect(cardNotes({ ...CARD, layout: "behind", ink: "#1f7a45" }, fine)).toEqual([]);
  });
  it("tidies the site's name", () => expect(siteName(" https://www.example.com/blog/ ")).toBe("www.example.com/blog"));
});
