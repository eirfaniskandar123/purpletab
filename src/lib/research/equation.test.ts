import { afterEach, describe, expect, it, vi } from "vitest";
import { definesOwn, hasGaps, KEYS, loadKept, pixelsOf, saveKept, sayWhy, standardTex, tooBig } from "./equation";

describe("Equation editor", () => {
  it("turns the typing box's own commands into standard LaTeX", () => {
    expect(standardTex("\\int_0^1x^2\\differentialD x")).toBe("\\int_0^1x^2\\mathrm{d}x");
    expect(standardTex("\\exponentialE^{\\imaginaryI\\pi}")).toBe("\\mathrm{e}^{\\mathrm{i}\\pi}");
    expect(standardTex("90\\degree")).toBe("90{}^{\\circ}");
    expect(standardTex("f^{\\doubleprime}\\mleft(x\\mright)")).toBe("f^{\\prime\\prime }\\left(x\\right)");
    // Longer names that start the same stay.
    expect(standardTex("\\letter\\slashed{x}\\coloneqq")).toBe("\\letter\\slashed{x}\\coloneqq");
  });
  it("sees empty boxes and definitions", () => {
    expect(hasGaps("\\frac{1}{\\placeholder{}}")).toBe(true);
    expect(hasGaps("\\frac{1}{2}")).toBe(false);
    expect(definesOwn("\\newcommand{\\q}{1}\\q")).toContain("\\newcommand");
    expect(definesOwn("\\def\\q{1}")).toContain("\\def");
    expect(definesOwn("\\left(x\\right)\\leq\\Defoo")).toBeNull();
  });
  it("says what's wrong in plain words", () => {
    expect(sayWhy("Extra open brace or missing close brace")).toBe("A closing } is missing.");
    expect(sayWhy("Extra close brace or missing open brace")).toBe("There is one } too many.");
    expect(sayWhy("Undefined control sequence \\foo")).toBe("\\foo isn’t a LaTeX command this tool knows.");
    expect(sayWhy("Extra \\left or missing \\right")).toMatch(/^A bracket opens/);
    expect(sayWhy("Missing \\end{matrix}")).toBe("\\end{matrix} is missing.");
    expect(sayWhy("Double exponent: use braces to clarify")).toMatch(/^There are two powers/);
    expect(sayWhy("Something new")).toMatch(/^This LaTeX isn’t finished/);
  });
  it("works out the size, and what's too large to draw", () => {
    expect(pixelsOf(68, 300)).toBe(300);
    expect(tooBig(15000, 3000)).toBe(false);
    expect(tooBig(17000, 10)).toBe(true);
    expect(tooBig(12000, 12000)).toBe(true);
  });
  it("gives every button its own name", () => {
    for (const list of Object.values(KEYS)) expect(new Set(list.map((k) => k.name)).size).toBe(list.length);
  });
});

describe("kept equations", () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = (start?: string) => {
    const m = new Map<string, string>(start == null ? [] : [["localtab:equations", start]]);
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    return m;
  };
  it("come back, and leave nothing behind when the last one goes", () => {
    const m = store();
    expect(loadKept()).toEqual([]);
    expect(saveKept(["x^2", "y"])).toBe(true);
    expect(loadKept()).toEqual(["x^2", "y"]);
    saveKept([]);
    expect(m.size).toBe(0);
  });
  it("are checked when they're read", () => {
    store(JSON.stringify(["x", 5, null, " ", "x", "y".repeat(6000), { a: 1 }]));
    expect(loadKept()).toEqual(["x"]);
    store("{broken");
    expect(loadKept()).toEqual([]);
  });
});
