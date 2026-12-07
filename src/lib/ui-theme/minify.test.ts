import { describe, expect, it } from "vitest";
import { uiCss } from "./css";
import { minifyCss } from "./minify";
import { DEFAULT_UI, cleanSettings } from "./settings";
import { readSettings } from "./css";

describe("minifyCss", () => {
  it("removes comments and white space where CSS doesn't need it", () => {
    expect(minifyCss("a  >  b ,\n c {\n  color : red;\n  margin: 0  -1px;\n}\n")).toBe("a>b,c{color :red;margin:0 -1px}\n");
  });

  it("keeps the spaces calc() and selectors need", () => {
    const out = minifyCss(".a :hover { width: calc(100% - (2 * var(--x)) + 4px); }\n@media (min-width: 600px) and (max-width: 900px) { .b { top: 0 } }");
    expect(out).toContain("calc(100% - (2 * var(--x)) + 4px)");
    expect(out).toContain(".a :hover{");
    expect(out).toContain("@media (min-width:600px) and (max-width:900px){");
  });

  it("never changes strings or url()", () => {
    const css = `.a::after { content: "a  b ;  { }"; background: url("data:image/svg+xml,%3Csvg  xmlns='x'%3E"); }\n.b { background: url(x y.png) }`;
    const out = minifyCss(css);
    expect(out).toContain('content:"a  b ;  { }"');
    expect(out).toContain(`url("data:image/svg+xml,%3Csvg  xmlns='x'%3E")`);
    expect(out).toContain("url(x y.png)");
  });

  it("keeps the first /*! comment and drops the rest", () => {
    const out = minifyCss("/*! header\n * @settings {} */\n/* gone */ a { b: c }");
    expect(out.startsWith("/*! header\n * @settings {} */\n")).toBe(true);
    expect(out).not.toContain("gone");
  });

  it("a comment still separates two words", () => {
    expect(minifyCss("a/**/b{c:d}")).toBe("a b{c:d}\n");
  });

  it("makes ui.css smaller and its settings can still be read", () => {
    const s = cleanSettings({ ...DEFAULT_UI, name: "Teal shop", dark: "device" });
    const css = uiCss(s);
    const min = minifyCss(css);
    expect(min.length).toBeLessThan(css.length * 0.85);
    expect(min.split("\n").length).toBeLessThan(10);
    expect(readSettings(min)).toEqual(readSettings(css));
    expect(min).toMatch(/^\/\*! ui\.css · Teal shop · version /);
  });
});
