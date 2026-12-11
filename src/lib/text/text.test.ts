import { describe, expect, it } from "vitest";
import { convertCase, splitWords } from "./case";
import { countText, formatMinutes } from "./count";
import { duplicateKeys, formatJson, JsonError, parseJson } from "./json";
import { charSets, entropyBits, generatePassword, randomBelow, strength } from "./password";

describe("word counter", () => {
  it("counts words, sentences and paragraphs", () => {
    const s = countText("Don't panic. It's a well-known fact!\n\nNew paragraph here?");
    expect(s.words).toBe(9);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.lines).toBe(3);
    expect(s.characters).toBe(57);
  });

  it("counts words in languages without spaces", () => {
    expect(countText("我喜欢吃苹果").words).toBeGreaterThan(1);
  });

  it("lists repeated words, leaving out small common ones", () => {
    const s = countText("The cat and the cat and the dog. Dog dog dog!");
    expect(s.topWords[0]).toEqual({ word: "dog", count: 4 });
    expect(s.topWords.map((w) => w.word)).not.toContain("the");
  });

  it("formats reading time", () => {
    expect([formatMinutes(0), formatMinutes(0.5), formatMinutes(2), formatMinutes(4.5)]).toEqual(["0 s", "30 s", "2 min", "4 min 30 s"]);
  });
});

describe("case converter", () => {
  it("splits names with acronyms", () => {
    expect(splitWords("XMLHttpRequest")).toEqual(["XML", "Http", "Request"]);
    expect(splitWords("user_id-2 value")).toEqual(["user", "id", "2", "value"]);
  });

  it("converts to code cases", () => {
    expect(convertCase("XMLHttpRequest", "kebab")).toBe("xml-http-request");
    expect(convertCase("hello big world", "camel")).toBe("helloBigWorld");
    expect(convertCase("hello big world", "pascal")).toBe("HelloBigWorld");
    expect(convertCase("helloBigWorld", "snake")).toBe("hello_big_world");
    expect(convertCase("helloBigWorld", "constant")).toBe("HELLO_BIG_WORLD");
    expect(convertCase("hello big world", "dot")).toBe("hello.big.world");
  });

  it("writes titles and sentences, line by line", () => {
    expect(convertCase("the lord of the rings", "title")).toBe("The Lord of the Rings");
    expect(convertCase("HELLO FROM my iPhone", "title")).toBe("Hello From My iPhone");
    expect(convertCase("HELLO THERE. HOW ARE YOU?\nSECOND LINE", "sentence")).toBe("Hello there. How are you?\nSecond line");
  });
});

describe("password generator", () => {
  const opts = { length: 16, lower: true, upper: true, digits: true, symbols: true, noLookAlikes: false };

  it("has the right length and one of each chosen kind", () => {
    for (let n = 0; n < 50; n++) {
      const p = generatePassword({ ...opts, length: 4 });
      expect(p).toHaveLength(4);
      for (const set of charSets(opts)) expect([...p].some((c) => set.includes(c)), p).toBe(true);
    }
  });

  it("leaves out look-alike characters when asked", () => {
    const p = generatePassword({ ...opts, length: 400, noLookAlikes: true });
    expect(p).not.toMatch(/[Il1O0o]/);
  });

  it("throws away random values that would be unfair", () => {
    // 2^32 is not a multiple of 3, so the top value must be rejected and the next one used.
    const values = [0xffffffff, 7];
    expect(randomBelow(3, (b) => ((b[0] = values.shift()!), b))).toBe(1);
  });

  it("rates strength from the randomness", () => {
    expect(entropyBits({ ...opts, length: 20 })).toBeGreaterThan(120);
    expect(strength(30).label).toBe("Weak");
    expect(strength(110).label).toBe("Very strong");
  });
});

describe("JSON formatter", () => {
  it("keeps numbers and keys exactly as written", () => {
    const src = '{"big":12345678901234567890,"one":1.0,"exp":1e3,"k":1,"k":2,"s":"\\u00e9"}';
    expect(formatJson(parseJson(src), { indent: 0, sortKeys: false })).toBe(src);
    expect(duplicateKeys(parseJson(src))).toEqual(["k"]);
  });

  it("indents and sorts keys", () => {
    expect(formatJson(parseJson('{"b":[1,{}],"a":null}'), { indent: 2, sortKeys: true })).toBe('{\n  "a": null,\n  "b": [\n    1,\n    {}\n  ]\n}');
    expect(formatJson(parseJson("[1]"), { indent: "tab", sortKeys: false })).toBe("[\n\t1\n]");
  });

  it("points at mistakes with line and column", () => {
    const err = (s: string) => {
      try {
        parseJson(s);
      } catch (e) {
        return e as JsonError;
      }
      throw new Error("no error");
    };
    expect(err('{\n  "a": 1,\n}')).toMatchObject({ message: "Remove the comma before }", line: 3, column: 1 });
    expect(err('{"a": 1 "b": 2}')).toMatchObject({ line: 1, column: 9 });
    expect(err("{'a': 1}").message).toContain("double quotes");
    expect(err("[1, 2,]").message).toBe("Remove the comma before ]");
    expect(err('{"a": 01}').message).toContain("Numbers can't start with 0");
  });
});
