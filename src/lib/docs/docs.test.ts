import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type Layout, layoutDoc, type Measure, wrapInline } from "./layout";
import { cleanDoc, type Doc, freshBlock, newDoc, numbering, outline, safeHref, sampleDoc, tidyInline, txt } from "./model";
import { makePdf } from "./pdf";

const measure: Measure = (t, s, size) => [...t].length * size * (s.family === "mono" ? 0.6 : s.bold ? 0.56 : 0.5);
const R = { family: "sans" as const, bold: false, italic: false };
const fetchFont = async (url: string) => new Uint8Array(readFileSync(`public${url}`));
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

async function pdfText(bytes: Uint8Array) {
  const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await lib.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const pages: string[] = [];
  const links: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n);
    const c = await pg.getTextContent();
    pages.push(c.items.map((i) => ("str" in i ? i.str : "")).join(""));
    for (const a of await pg.getAnnotations()) links.push(a.url ?? (a.dest ? "dest" : "?"));
  }
  return { pages, links };
}

const texts = (l: Layout, sheet: number) =>
  l.sheets[sheet].ops
    .filter((o) => o.k === "text")
    .map((o) => (o.k === "text" ? o.text : ""))
    .join(" ");

describe("the document model", () => {
  it("tidies runs and keeps only web and email links", () => {
    expect(tidyInline([{ text: "a", b: true }, { text: "b", b: true }, { text: "" }, { text: "c" }])).toEqual([{ text: "ab", b: true }, { text: "c" }]);
    expect(safeHref("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeHref("mailto:a@b.co")).toBe("mailto:a@b.co");
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("https://x.com/\"onmouseover=")).toBeUndefined();
  });

  it("numbers pages, headings and figures", () => {
    const d = sampleDoc("pic1", { W: 10, H: 10, shapes: [], notes: {}, burn: false });
    const N = numbering(d);
    const heads = d.pages.flatMap((p) => p.blocks).filter((b) => b.t === "h2");
    expect(heads.map((b) => N.heads.get(b.id))).toEqual(["1.1", "1.2", "2.1", "3.1", "4.1"]);
    expect([...N.figures.values()]).toEqual([1, 2, 3]);
    expect(outline(d).filter((e) => e.level === 1).map((e) => e.text)).toEqual(["Summary", "Sign-in flow", "Upload screen", "Results"]);
  });

  it("reads saved files safely", () => {
    const d = cleanDoc({
      id: "../../x",
      title: 5,
      settings: { paper: "letter", font: "comic" },
      pages: [
        {
          title: "One",
          blocks: [
            { t: "p", text: [{ text: "hi", href: "javascript:alert(1)" }, { text: "<b>", b: true }] },
            { t: "script", text: "x" },
            { t: "shot", pic: "a/b", marks: { W: 10, H: 10 } },
            { t: "table", rows: [[[{ text: "a" }]], [[{ text: "b" }], [{ text: "c" }]]] },
          ],
        },
      ],
    })!;
    expect(d.id).not.toBe("../../x");
    expect(d.title).toBe("");
    expect(d.settings).toMatchObject({ paper: "letter", font: "sans" });
    const [p, shot, table] = d.pages[0].blocks;
    expect(p).toMatchObject({ t: "p", text: [{ text: "hi" }, { text: "<b>", b: true }] });
    expect(JSON.stringify(p)).not.toContain("javascript");
    expect(shot).toMatchObject({ t: "shot", pic: null, marks: null });
    expect(table.t === "table" && table.rows.map((r) => r.length)).toEqual([2, 2]);
    expect(cleanDoc({ pages: [] })).toBeNull();
    expect(cleanDoc("nope")).toBeNull();
  });

  it("starts documents from templates", () => {
    expect(newDoc("review").pages.map((p) => p.title)).toEqual(["Summary", "Findings", "Next steps"]);
    expect(newDoc().pages).toHaveLength(1);
    expect(freshBlock("table")).toMatchObject({ t: "table", head: true });
  });
});

describe("laying out pages", () => {
  it("wraps words, keeps mixed styles in one word, and cuts words too long for a line", () => {
    const lines = wrapInline([{ text: "one two " }, { text: "thr", b: true }, { text: "ee four" }], R, 10, 50, measure);
    expect(lines.map((l) => l.pieces.map((p) => p.text).join(""))).toEqual(["one two", "three", "four"]);
    const long = wrapInline(txt("abcdefghijklmnopqrstuvwxyz"), R, 10, 50, measure);
    expect(long.map((l) => l.pieces.map((p) => p.text).join(""))).toEqual(["abcdefghij", "klmnopqrst", "uvwxyz"]);
    expect(wrapInline(txt("a\nb"), R, 10, 500, measure)).toHaveLength(2);
  });

  it("puts a cover and contents first, with page numbers that match", () => {
    const d = sampleDoc("pic1", { W: 1440, H: 900, shapes: [], notes: {}, burn: false });
    const figs = new Map(d.pages.flatMap((p) => p.blocks).filter((b) => b.t === "shot" || b.t === "flow" || b.t === "chart").map((b) => [b.id, { w: 1200, h: 800 }]));
    const l = layoutDoc(d, measure, figs, "17 December 2026");
    expect(l.sheets[0].kind).toBe("cover");
    expect(l.sheets[1].kind).toBe("contents");
    expect(texts(l, 0)).toContain("Upload flow review");
    // Each contents line points at the sheet its page or heading is on.
    for (const e of l.toc) expect(texts(l, e.sheet)).toContain(e.text.split(" ")[0]);
    expect(texts(l, 1)).toContain(`${l.toc[0].sheet + 1}`);
    // Every document page starts a new sheet.
    const firsts = l.sheets.filter((s, i) => s.kind === "content" && l.sheets[i - 1]?.page !== s.page);
    expect(firsts).toHaveLength(4);
    // Nothing is drawn past the bottom margin.
    for (const s of l.sheets) for (const o of s.ops) if (o.k === "text") expect(o.y).toBeLessThan(l.h);
  });

  it("splits long text over sheets and repeats a table's header row", () => {
    const d: Doc = newDoc();
    d.settings = { ...d.settings, cover: false, contents: false };
    d.pages[0].title = "Long";
    d.pages[0].blocks = [
      ...Array.from({ length: 30 }, () => ({ id: Math.random().toString(36).slice(2), t: "p" as const, text: txt("word ".repeat(60)) })),
      { id: "tbl", t: "table", head: true, rows: [[txt("Name"), txt("Value")], ...Array.from({ length: 80 }, (_, i) => [txt(`Row ${i}`), txt(String(i))])] },
    ];
    const l = layoutDoc(d, measure, new Map(), "today");
    expect(l.sheets.length).toBeGreaterThan(4);
    const withRows = l.sheets.filter((s) => s.ops.some((o) => o.k === "text" && o.text === "Row"));
    expect(withRows.length).toBeGreaterThan(1);
    for (const s of withRows) expect(s.ops.some((o) => o.k === "text" && o.text === "Name")).toBe(true);
  });
});

describe("the PDF", () => {
  it("has selectable text, page-numbered contents, and links", async () => {
    const d = sampleDoc("pic1", { W: 1440, H: 900, shapes: [{ t: "num", x: 5, y: 5, n: 1, c: "#f25a18" }], notes: { 1: "Upload button note" }, burn: false });
    d.pages[0].blocks.push({ id: "lnk", t: "p", text: [{ text: "See " }, { text: "the site", href: "https://example.com/" }] });
    const figs = new Map(d.pages.flatMap((p) => p.blocks).filter((b) => b.t === "shot" || b.t === "flow" || b.t === "chart").map((b) => [b.id, { w: 300, h: 200 }]));
    const { bytes, layout } = await makePdf(d, { today: "17 December 2026", figs, pictures: async () => ({ bytes: PNG }), fetcher: fetchFont });
    const { pages, links } = await pdfText(bytes);
    expect(pages).toHaveLength(layout.sheets.length);
    expect(pages[0]).toContain("Upload flow review");
    expect(pages[1]).toContain("Contents");
    expect(pages.join(" ")).toContain("Upload button note");
    expect(pages.join(" ")).toContain("Figure 2.");
    expect(links).toContain("https://example.com/");
    expect(links.filter((l) => l === "dest").length).toBe(layout.toc.length);
  }, 30_000);
});

describe("the other downloads", () => {
  const evil = () => {
    const d = newDoc("blank");
    d.title = "<script>alert(1)</script> & co";
    d.pages[0].title = "Start";
    d.pages[0].blocks = [
      { id: "p1", t: "p", text: [{ text: "Hello <b>", b: true }, { text: " a link", href: "https://example.com/?a=1&b=2" }] },
      { id: "h1", t: "h2", text: txt("# not a heading") },
      { id: "c1", t: "code", code: "if (a < b) {}\n```" },
      { id: "t1", t: "table", head: true, rows: [[txt("A|B"), txt("C")], [txt("1"), txt("2")]] },
      { id: "s1", t: "shot", pic: "pic1", marks: { W: 1, H: 1, shapes: [], notes: {}, burn: false }, caption: "A <picture>", showNotes: true },
    ];
    return d;
  };
  const figs = new Map([["s1", { bytes: PNG, w: 1, h: 1 }]]);

  it("makes a web page with every bit of text escaped", async () => {
    const { toHtml } = await import("./export");
    const html = toHtml(evil(), figs, "17 December 2026");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; co");
    expect(html).toContain("<strong>Hello &lt;b&gt;</strong>");
    expect(html).toContain('href="https://example.com/?a=1&amp;b=2"');
    expect(html).toContain("data:image/png;base64,");
    expect(html).toContain("Figure 1.");
  });

  it("makes Markdown that reads back as the same text", async () => {
    const { toMarkdown } = await import("./export");
    const { md, images } = toMarkdown(evil(), figs);
    expect(md).toContain("**Hello \\<b\\>**");
    expect(md).toContain("[a link](https://example.com/?a=1&b=2)");
    expect(md).toContain("### 1.1 # not a heading");
    expect(md).toContain("````\nif (a < b) {}\n```\n````");
    expect(md).toContain("| A\\|B | C |");
    expect(md).toContain("![A \\<picture\\>](images/figure-1.png)");
    expect(images).toEqual([{ name: "figure-1.png", bytes: PNG }]);
  });

  it("makes a Word file with headings, a contents field, the picture and escaped text", async () => {
    const { toDocx } = await import("./export");
    const { default: Zip } = await import("jszip");
    const blob = await toDocx(evil(), figs, "17 December 2026");
    const zip = await Zip.loadAsync(new Uint8Array(await blob.arrayBuffer()));
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain('w:val="Heading1"');
    expect(xml).toContain('w:val="Heading2"');
    expect(xml).toContain("TOC \\o");
    expect(xml).toContain("&lt;script&gt;");
    expect(xml).not.toContain("<script>");
    expect(xml).toContain("<w:tblHeader/>");
    expect(zip.file("word/media/image1.png")).toBeTruthy();
    const rels = await zip.file("word/_rels/document.xml.rels")!.async("string");
    expect(rels).toContain('Target="https://example.com/?a=1&amp;b=2" TargetMode="External"');
    expect(await zip.file("word/settings.xml")!.async("string")).toContain("updateFields");
  });
});

describe("saved document files", () => {
  it("saves and opens a document with its pictures", async () => {
    const { packDoc, unpackDoc } = await import("./file");
    const d = sampleDoc("pic1", { W: 1, H: 1, shapes: [], notes: {}, burn: false });
    const blob = await packDoc(d, new Map([["pic1", { blob: new Blob([PNG]), w: 1, h: 1 }]]));
    const back = await unpackDoc(new Uint8Array(await blob.arrayBuffer()));
    expect(back.doc.title).toBe(d.title);
    expect(back.doc.pages.length).toBe(d.pages.length);
    expect(back.pics).toEqual([{ id: "pic1", bytes: PNG, type: "image/png", w: 1, h: 1 }]);
  });

  it("turns down files that aren't saved documents, and drops pictures that aren't pictures", async () => {
    const { unpackDoc, DocFileError } = await import("./file");
    const { default: Zip } = await import("jszip");
    await expect(unpackDoc(new TextEncoder().encode("hello"))).rejects.toBeInstanceOf(DocFileError);
    const z = new Zip();
    z.file("document.json", JSON.stringify({ kind: "something-else" }));
    await expect(unpackDoc(await z.generateAsync({ type: "uint8array" }))).rejects.toThrow(/isn't a saved document/);
    const d = sampleDoc("pic1", { W: 1, H: 1, shapes: [], notes: {}, burn: false });
    const z2 = new Zip();
    z2.file("document.json", JSON.stringify({ kind: "localtab-doc", version: 1, doc: d, pictures: [{ id: "pic1", w: 1, h: 1 }] }));
    z2.file("pictures/pic1", "<svg onload=alert(1)>");
    const back = await unpackDoc(await z2.generateAsync({ type: "uint8array" }));
    expect(back.pics).toEqual([]);
    const shot = back.doc.pages.flatMap((p) => p.blocks).find((b) => b.t === "shot");
    expect(shot && shot.t === "shot" && shot.pic).toBeNull();
  });
});
