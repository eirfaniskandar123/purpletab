import { describe, expect, it } from "vitest";
import { cutScript, dragLine, issues, type Line, lineAt, LONGEST, parseSubtitles, splitLine, spread, tapLine, toSrt, toVtt } from "./subtitles";

const L = (...all: [number, number, string][]): Line[] => all.map(([start, end, text], id) => ({ id, start, end, text }));

describe("subtitle files", () => {
  it("reads what it writes", () => {
    const lines = L([0.4, 2.8, "Hi, welcome back."], [3, 5.6, "Two\nrows"], [3661.007, 3662.5, "5 < 6 & 7 > 2"]);
    const plain = lines.map(({ start, end, text }) => ({ start, end, text }));
    expect(parseSubtitles(toSrt(lines))).toEqual(plain);
    expect(parseSubtitles(toVtt(lines))).toEqual(plain);
    expect(toSrt(lines)).toContain("1\n00:00:00,400 --> 00:00:02,800\nHi, welcome back.\n\n2\n");
    expect(toVtt(lines)).toMatch(/^WEBVTT\n\n00:00:00\.400 --> 00:00:02\.800\n/);
    expect(toVtt(lines)).toContain("01:01:01.007 --> 01:01:02.500\n5 &lt; 6 &amp; 7 &gt; 2");
  });

  it("copes with what real files do", () => {
    const srt = "\uFEFF1\r\n00:00:01,5 --> 00:00:02,000 X1:10 Y1:20\r\n<i>Hello</i> {\\an8}there\r\n\r\n\r\n2\r\n00:00:03.000 --> 00:00:04.000\r\nNo empty line after this\r\n3\r\n00:00:05,000 --> 00:00:06,000\r\n2024\r\n";
    expect(parseSubtitles(srt)).toEqual([
      { start: 1.5, end: 2, text: "Hello there" },
      { start: 3, end: 4, text: "No empty line after this" },
      { start: 5, end: 6, text: "2024" },
    ]);
    const vtt = "WEBVTT - a title\n\nNOTE a comment\n\nSTYLE\n::cue { color: red }\n\nintro\n00:01.000 --> 00:02.000 align:start\n<v Ann>Hi &amp; bye</v>\n\n00:05.000 --> 00:04.000\nbackwards";
    expect(parseSubtitles(vtt)).toEqual([{ start: 1, end: 2, text: "Hi & bye" }]);
    expect(parseSubtitles("just some words")).toEqual([]);
    expect(parseSubtitles("1\n00:00:01,000 --> 00:00:02,000\n2 < 3 and 4 > 1")[0].text).toBe("2 < 3 and 4 > 1");
  });

  it("can't be broken from inside a line", () => {
    const srt = toSrt(L([0, 1, "a\n\n\nb --> c"], [1, 2, "  "], [2, 3, "last"]));
    expect(parseSubtitles(srt).map((l) => l.text)).toEqual(["a\nb → c", "last"]);
    expect(srt).toContain("\n2\n00:00:02,000"); // the empty line leaves no hole in the numbers
  });
});

describe("a script", () => {
  it("is cut at sentences, then at a comfortable length", () => {
    const lines = cutScript("Hi, welcome back! Today a big fern is moving.\nIt costs 3.50 now. " + "word ".repeat(40));
    expect(lines.slice(0, 3)).toEqual(["Hi, welcome back!", "Today a big fern is moving.", "It costs 3.50 now."]);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(LONGEST);
    expect(lines.at(-1)!.length).toBeGreaterThan(20); // no lonely last word
    expect(cutScript(" \n ")).toEqual([]);
    expect(cutScript("no full stop")).toEqual(["no full stop"]);
  });
  it("keeps every word", () => {
    const text = 'She said "Go." Then 1.5 km later… nothing?! Really. www.site.com is gone, Mr. Lee.';
    expect(cutScript(text).join(" ").replace(/\s+/g, " ")).toBe(text);
  });
  it("cuts text without spaces", () => {
    const lines = cutScript("今天".repeat(60));
    expect(lines.length).toBeGreaterThan(2);
    expect(lines.join("")).toBe("今天".repeat(60));
  });
  it("is spread over the whole video, with more time for longer lines", () => {
    const s = spread(["Hi", "A much longer line than that"], 10);
    expect(s[0].start).toBe(0);
    expect(s[1].start).toBe(s[0].end);
    expect(s[1].end).toBe(10);
    expect(s[1].end - s[1].start).toBeGreaterThan(s[0].end);
  });
});

describe("editing", () => {
  it("points out lines that are hard to follow", () => {
    const lines = L([0, 3, "Hello there"], [2, 2.5, "Far too many words for half a second of time"], [4, 4.3, "Hey"], [5, 6, ""]);
    expect(issues(lines, 0)).toEqual(["Runs into the next line."]);
    expect(issues(lines, 1)[0]).toContain("Too quick to read. Give it about 2.6 seconds");
    expect(issues(lines, 2)).toEqual(["On screen for less than a second."]);
    expect(issues(lines, 3)[0]).toContain("No words yet");
  });
  it("finds the line on screen", () => {
    const lines = L([0, 5, "a"], [2, 3, "b"], [6, 7, "c"]);
    expect([-1, 0, 2, 3, 5, 6.5, 7].map((t) => lineAt(lines, t))).toEqual([-1, 0, 1, 0, -1, 2, -1]);
    expect(lineAt([], 1)).toBe(-1);
  });
  it("splits near the middle, after a comma when there is one", () => {
    const [a, b] = splitLine({ start: 0, end: 4, text: "Give it light, a little water and time" })!;
    expect([a.text, b.text]).toEqual(["Give it light,", "a little water and time"]);
    expect(a.end).toBe(b.start);
    expect(splitLine({ start: 0, end: 4, text: "Hello" })).toBeNull();
  });
  it("times lines by tapping and keeps them in order", () => {
    let lines = L([0, 1, "a"], [1, 2, "b"], [2, 3, "c"]);
    lines = tapLine(lines, 0, 2.5, 10);
    expect(lines[0]).toMatchObject({ start: 2.5, end: 3.5 });
    expect(lines[1].start).toBeGreaterThanOrEqual(lines[0].end);
    lines = tapLine(lines, 1, 4.2, 10);
    expect(lines[0].end).toBe(4.2);
    expect(lines[1].start).toBe(4.2);
    lines = tapLine(tapLine(lines, 2, 6, 10), 3, 9, 10);
    expect(lines.map((l) => [l.start, l.end])).toEqual([[2.5, 4.2], [4.2, 6], [6, 9]]);
  });
  it("survives fast tapping at the very end", () => {
    let lines = L([0, 1, "a"], [1, 2, "b"], [2, 3, "c"]);
    for (let i = 0; i <= 3; i++) lines = tapLine(lines, i, 9.95, 10);
    for (const l of lines) {
      expect(l.end).toBeGreaterThan(l.start);
      expect(l.end).toBeLessThanOrEqual(10);
    }
  });
  it("stops a dragged block at its neighbours", () => {
    const lines = L([0, 1, "a"], [2, 3, "b"], [4, 5, "c"]);
    expect(dragLine(lines, 1, "all", 9, 10)).toEqual([3, 4]);
    expect(dragLine(lines, 1, "all", -9, 10)).toEqual([1, 2]);
    expect(dragLine(lines, 1, "end", 9, 10)).toEqual([2, 4]);
    expect(dragLine(lines, 1, "start", 9, 10)).toEqual([2.8, 3]);
    expect(dragLine(lines, 2, "all", 99, 10)).toEqual([9, 10]);
    // Lines that already overlap can still be moved apart.
    expect(dragLine(L([0, 3, "a"], [2, 4, "b"]), 1, "all", 1, 10)).toEqual([3, 5]);
    // But the first one never starts after the second.
    expect(dragLine(L([0, 3, "a"], [2, 4, "b"]), 0, "start", 9, 10)).toEqual([2, 3]);
  });
});
