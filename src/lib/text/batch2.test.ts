import { describe, expect, it } from "vitest";
import { CLEAN_DEFAULTS, cleanText } from "./clean";
import { countText, syllables } from "./count";
import { CODECS, decode, encode } from "./encode";

const ch = (...codes: number[]) => String.fromCharCode(...codes);
const off = { ...CLEAN_DEFAULTS, spaces: false, blank: "keep" as const, hidden: false };

describe("cleanText", () => {
  it("by default tidies spaces, hidden characters and runs of blank lines", () => {
    const zwsp = ch(0x200b);
    const nbsp = ch(0xa0);
    const messy = `  Hello   world${zwsp}  \n\n\n\nSecond${nbsp}line\t\there  \n`;
    expect(cleanText(messy, CLEAN_DEFAULTS)).toBe("Hello world\n\nSecond line here");
  });

  it("removes every blank line, or keeps them", () => {
    expect(cleanText("a\n\n\nb\n\nc", { ...CLEAN_DEFAULTS, blank: "none" })).toBe("a\nb\nc");
    expect(cleanText("a\n\n\nb", { ...off, blank: "keep" })).toBe("a\n\n\nb");
  });

  it("joins lines broken mid-sentence, but keeps sentence ends, lists and paragraphs", () => {
    const pdf = "The quick brown\nfox jumps over\nthe lazy dog.\nA new line.\n\n- one\n- two\nexam-\nple text";
    expect(cleanText(pdf, { ...CLEAN_DEFAULTS, joinLines: true })).toBe("The quick brown fox jumps over the lazy dog.\nA new line.\n\n- one\n- two example text");
  });

  it("straightens quotes", () => {
    expect(cleanText("“It’s fine,” she said.", { ...off, straightQuotes: true })).toBe('"It\'s fine," she said.');
  });

  it("strips HTML and reads entities", () => {
    expect(cleanText("<p>Fish &amp; chips</p><p>A&#39;s <b>best</b></p><script>x()</script>", { ...CLEAN_DEFAULTS, html: true })).toBe("Fish & chips\nA's best");
  });

  it("removes repeated lines and keeps the first", () => {
    expect(cleanText("apple\npear\napple\n\npear\nfig", { ...off, duplicates: true })).toBe("apple\npear\n\nfig");
  });

  it("removes emoji, including joined ones and flags, but keeps © and ™", () => {
    const family = String.fromCodePoint(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467);
    const flag = String.fromCodePoint(0x1f1f2, 0x1f1fe);
    const thumbs = String.fromCodePoint(0x1f44d, 0x1f3fd);
    expect(cleanText(`Hi ${family} there ${flag}${thumbs} © 2026 Brand™`, { ...CLEAN_DEFAULTS, emoji: true })).toBe("Hi there © 2026 Brand™");
  });
});

describe("encode and decode", () => {
  const samples = ["Hello, world!", "Café & crème <brûlée> \"quoted\" 'x'", `Emoji ${String.fromCodePoint(0x1f600)} and 中文`, "a+b=c?d/e#f"];
  for (const { id } of CODECS) {
    it(`${id}: decoding gives back the original`, () => {
      for (const s of samples) expect(decode(encode(s, id), id)).toEqual({ ok: true, text: s });
    });
  }

  it("writes each format the usual way", () => {
    expect(encode("a b&c", "url")).toBe("a%20b%26c");
    expect(encode("Hi ü", "base64")).toBe("SGkgw7w=");
    expect(encode('<a href="x">', "html")).toBe("&lt;a href=&quot;x&quot;&gt;");
    expect(encode("é", "unicode")).toBe("\\u00e9");
    expect(encode("Hi", "hex")).toBe("48 69");
  });

  it("reads URL-safe Base64 without padding, and Unicode escapes in braces", () => {
    expect(decode("SGkgw7w", "base64")).toEqual({ ok: true, text: "Hi ü" });
    expect(decode("-_8", "base64").ok).toBe(false); // bytes, not text
    expect(decode("\\u{1F600}!", "unicode")).toEqual({ ok: true, text: String.fromCodePoint(0x1f600) + "!" });
    expect(decode("&eacute;&#233;&#xE9;", "html")).toEqual({ ok: true, text: "&eacute;éé" });
  });

  it("says what's wrong instead of failing", () => {
    expect(decode("100%", "url")).toMatchObject({ ok: false, error: expect.stringContaining("%") });
    expect(decode("not base64!", "base64")).toMatchObject({ ok: false });
    expect(decode("abc", "hex")).toMatchObject({ ok: false, error: expect.stringContaining("two digits") });
  });
});

describe("readability", () => {
  it("counts syllables near enough", () => {
    expect(["cat", "table", "elephant", "readability", "jumped", "the"].map(syllables)).toEqual([1, 2, 3, 5, 1, 1]);
  });

  it("scores short plain sentences as easy and long ones as hard", () => {
    const easy = "The cat sat on the mat. It was a warm day. The sun was out. We had tea and cake. Then we went home to bed.";
    const hard =
      "Notwithstanding considerable organisational complexity, the implementation of comprehensive interdisciplinary methodologies necessitates substantial institutional commitment. Consequently, administrative stakeholders systematically evaluate alternative organisational configurations before authorising significant expenditure.";
    const e = countText(easy).readability!;
    const h = countText(hard).readability!;
    expect(e.ease).toBeGreaterThan(80);
    expect(h.ease).toBeLessThan(30);
    expect(h.grade).toBeGreaterThan(e.grade);
  });

  it("finds sentences over 25 words", () => {
    const long = Array.from({ length: 30 }, () => "word").join(" ") + ". Short one here. And another short one.";
    expect(countText(long).readability!.longSentences).toBe(1);
  });

  it("gives no score for too little text or text not in Latin letters", () => {
    expect(countText("Too short. Really.").readability).toBeNull();
    expect(countText("这是一个句子。".repeat(20)).readability).toBeNull();
  });
});
