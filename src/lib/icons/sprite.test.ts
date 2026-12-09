import { describe, expect, it } from "vitest";
import { readSprite, spriteFile, symbolFor } from "./sprite";

const save = symbolFor("save", '<path d="M1 1h2" /><circle cx="5" cy="5" r="1" />');
const plus = symbolFor("plus", '<path d="M5 12h14" />');

describe("ui-icons.min.svg", () => {
  it("has one symbol to a line, ending with </svg> so new lines go above it", () => {
    const lines = spriteFile([save, plus]).trimEnd().split("\n");
    expect(lines[0]).toBe('<svg xmlns="http://www.w3.org/2000/svg">');
    expect(lines[1]).toContain("Lucide (ISC licence");
    expect(lines[1]).not.toContain("Phosphor");
    expect(lines[2]).toBe('<symbol id="ui-i-save" viewBox="0 0 24 24"><path d="M1 1h2"/><circle cx="5" cy="5" r="1"/></symbol>');
    expect(lines.at(-1)).toBe("</svg>");
  });

  it("carries the notice of the set each icon is from", () => {
    const heart = symbolFor("heart", '<path d="M1 1h2" />', true);
    expect(spriteFile([heart]).split("\n")[1]).toContain("Phosphor (MIT licence");
    expect(spriteFile([heart])).not.toContain("Lucide");
    const both = spriteFile([heart, save]).split("\n");
    expect(both[1]).toContain("Phosphor");
    expect(both[2]).toContain("Lucide");
    expect(spriteFile([])).toContain("Phosphor");
  });

  it("reads back what it wrote", () => {
    const read = readSprite(spriteFile([save, plus]))!;
    expect(read.icons).toEqual([save, plus]);
    expect(read.others).toEqual([]);
  });

  it("keeps your own symbols, and the last of two with one name", () => {
    const logo = "<symbol id='logo' viewBox='0 0 10 10'>\n  <path d='M0 0h10'/>\n</symbol>";
    const newer = symbolFor("save", '<path d="M9 9h1" />');
    const read = readSprite(`<svg>${logo}${save.symbol}${plus.symbol}${newer.symbol}</svg>`)!;
    expect(read.others).toEqual([logo]);
    expect(read.icons).toEqual([newer, plus]);
    expect(spriteFile(read.icons, read.others)).toContain(logo);
  });

  it("is null for anything else", () => {
    expect(readSprite(".ui-btn { color: red }")).toBeNull();
    expect(readSprite('<svg><path d="M0 0"/></svg>')).toBeNull();
    expect(readSprite(`<svg><!-- ${save.symbol} --></svg>`)).toBeNull();
  });
});
