import { degrees, PDFDocument, PDFName, PageSizes, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { blankEdges, clampEdges, cropPdf, MM, PAPER, pickPages, resizePdf, resizePlan } from "./crop";
import { buildRedacted, findIn, multiply, quickFind, readRuns, wordsPattern } from "./redact";
import { assemble, countText, type Piece, repeatedEdges, toLines } from "./text";

const pdfjs = () => import("pdfjs-dist/legacy/build/pdf.mjs");

async function openJs(bytes: Uint8Array) {
  const lib = await pdfjs();
  return { lib, doc: await lib.getDocument({ data: bytes.slice(), verbosity: 0 }).promise };
}

async function textOf(bytes: Uint8Array, n: number) {
  const { doc } = await openJs(bytes);
  const c = await (await doc.getPage(n)).getTextContent();
  return c.items.map((i) => ("str" in i ? i.str : "")).join(" ");
}

/** A small one-pixel PNG, standing in for a drawn page. */
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

async function invoice() {
  const doc = await PDFDocument.create();
  doc.setTitle("Invoice 118");
  doc.setAuthor("Someone");
  const f = await doc.embedFont(StandardFonts.Helvetica);
  const p = doc.addPage(PageSizes.A4);
  const lines = ["Billed to: Maria Santos", "Email: maria.santos@example.com", "Phone: +60 12-345 6789", "Bank: MY12 3456 7890 1234 5678", "Card: 4821 7730 1296 0045", "Issued 16/12/2026", "Totals 2025 2026"];
  lines.forEach((t, i) => p.drawText(t, { x: 60, y: 760 - i * 20, size: 12, font: f }));
  doc.addPage(PageSizes.A4).drawText("Notes for Maria on page two", { x: 60, y: 760, size: 12, font: f });
  return doc.save();
}

describe("PDF to text", () => {
  const piece = (str: string, x: number, y: number, h = 10): Piece => ({ str, x, y, w: str.length * 5, h });

  it("groups pieces into lines and keeps reading order", () => {
    const lines = toLines([piece("world", 60, 100), piece("Hello", 20, 101), piece("Next line", 20, 114)]);
    expect(lines.map((l) => l.text)).toEqual(["Hello world", "Next line"]);
  });

  it("joins lines into paragraphs, joins split words, and drops repeated headers and page numbers", () => {
    const WORD = ["", "first", "second", "third"];
    const page = (n: number) => ({
      width: 600,
      height: 800,
      lines: toLines([
        piece("Annual report 2026", 20, 20),
        piece(`This ${WORD[n]} year we grew in every invest-`, 20, 60),
        piece("ment area and more.", 20, 72),
        piece(`A new ${WORD[n]} paragraph.`, 20, 100),
        piece(`Page ${n} of 3`, 280, 760),
      ]),
    });
    const pages = [page(1), page(2), page(3)];
    expect([...repeatedEdges(pages)[0]].sort()).toEqual([0, 4]);
    const out = assemble(pages, [1, 3], { mode: "flow", joinHyphens: true, dropEdges: true, markPages: true });
    expect(out).toBe("--- Page 1 ---\n\nThis first year we grew in every investment area and more.\n\nA new first paragraph.\n\n--- Page 3 ---\n\nThis third year we grew in every investment area and more.\n\nA new third paragraph.");
    const kept = assemble(pages, [2], { mode: "flow", joinHyphens: false, dropEdges: false, markPages: false });
    expect(kept).toContain("invest- ment");
    expect(kept.startsWith("Annual report 2026")).toBe(true);
  });

  it("keeps columns lined up in layout mode", () => {
    const lines = toLines([piece("Region", 20, 20), piece("2026", 120, 20), piece("North", 20, 32), piece("$4.6m", 120, 32)]);
    const out = assemble([{ lines, width: 600, height: 800 }], [1], { mode: "layout", joinHyphens: true, dropEdges: false, markPages: false });
    const [a, b] = out.split("\n");
    expect(a.indexOf("2026")).toBe(b.indexOf("$4.6m"));
  });

  it("counts words and characters", () => {
    expect(countText("Hello, world. It’s 2026!")).toEqual({ words: 4, chars: 24 });
  });

  it("keeps short lines, like an address, on their own lines", () => {
    const lines = toLines([piece("A long first line of a normal paragraph here.", 20, 20), piece("Short line", 20, 32), piece("Another short one", 20, 44)]);
    expect(assemble([{ lines, width: 600, height: 800 }], [1], { mode: "flow", joinHyphens: true, dropEdges: false, markPages: false })).toBe("A long first line of a normal paragraph here. Short line\nAnother short one");
  });
});

describe("Crop and resize pages", () => {
  it("keeps edges inside the page", () => {
    expect(clampEdges({ top: -5, bottom: 10, left: 400, right: 400 }, 600, 800)).toEqual({ top: 0, bottom: 10, left: 282, right: 282 });
    expect(pickPages("odd", 5)).toEqual([1, 3, 5]);
    expect(pickPages("even", 5)).toEqual([2, 4]);
    expect(pickPages(2, 5)).toEqual([2]);
  });

  it("sets the crop box from the edges you see, also on turned pages", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([600, 800]);
    doc.addPage([600, 800]).setRotation(degrees(90));
    const edges = { top: 10, bottom: 20, left: 30, right: 40 };
    const out = await PDFDocument.load(await cropPdf(await doc.save(), new Map([[1, edges], [2, edges]])));
    expect(out.getPage(0).getCropBox()).toEqual({ x: 30, y: 20, width: 530, height: 770 });
    // Turned a quarter: what you see as the left edge is the page's bottom.
    const b = out.getPage(1).getCropBox();
    expect([b.x, b.y, b.width, b.height]).toEqual([10, 30, 570, 730]);
  });

  it("finds the blank edges of a drawn page", () => {
    const w = 100;
    const h = 100;
    const data = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 20; y < 70; y++) for (let x = 10; x < 80; x++) data.set([0, 0, 0, 255], (y * w + x) * 4);
    data.set([0, 0, 0, 255], (95 * w + 95) * 4); // one speck of dust
    expect(blankEdges(data, w, h)).toEqual({ top: 0.2, bottom: 0.3, left: 0.1, right: 0.2 });
    expect(blankEdges(new Uint8ClampedArray(w * h * 4).fill(255), w, h)).toBeNull();
  });

  it("puts pages on new paper, scaled or kept, and moves links with them", async () => {
    expect(resizePlan({ w: 612, h: 792 }, { paper: PAPER.A4, fit: "keep", orientation: "same" }).cut.x).toBeCloseTo(8.36, 1);
    expect(resizePlan({ w: 842, h: 595 }, { paper: PAPER.A4, fit: "scale", orientation: "same" }).w).toBeCloseTo(841.89);
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const p = doc.addPage(PageSizes.Letter);
    p.drawText("Letter page", { x: 50, y: 700, font: f, size: 12 });
    const link = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [50, 700, 150, 720] }));
    p.node.set(PDFName.of("Annots"), doc.context.obj([link]));
    const out = await PDFDocument.load(await resizePdf(await doc.save(), { paper: PAPER.A4, fit: "scale", orientation: "same" }));
    const page = out.getPage(0);
    expect(page.getWidth()).toBeCloseTo(595.28, 1);
    expect(page.getHeight()).toBeCloseTo(841.89, 1);
    const s = 595.28 / 612;
    const rect = (out.context.lookup(page.node.Annots()!.get(0)) as import("pdf-lib").PDFDict).get(PDFName.of("Rect"))!.toString();
    const ty = (841.89 - 792 * s) / 2;
    expect(rect).toContain(String(Math.round(50 * s * 100) / 100).slice(0, 4));
    expect(Number(rect.replace(/[[\]]/g, "").trim().split(/\s+/)[1])).toBeCloseTo(700 * s + ty, 1);
    expect(await textOf(await out.save(), 1)).toContain("Letter page");
    expect(MM * 25.4).toBe(72);
  });
});

describe("Redact PDF", () => {
  it("finds typed words, emails, phone numbers and card numbers", async () => {
    const { lib, doc } = await openJs(await invoice());
    const runs = await readRuns(await doc.getPage(1));
    expect(multiply([1, 0, 0, -1, 0, 800], [12, 0, 0, 12, 60, 700])).toEqual(lib.Util.transform([1, 0, 0, -1, 0, 800], [12, 0, 0, 12, 60, 700]));
    expect(findIn(runs, wordsPattern("maria   santos")!).map((f) => f.text)).toEqual(["Maria Santos"]);
    expect(findIn(runs, wordsPattern("maria")!).length).toBe(2);
    expect(quickFind(runs, "emails").map((f) => f.text)).toEqual(["maria.santos@example.com"]);
    expect(quickFind(runs, "phones").map((f) => f.text)).toEqual(["+60 12-345 6789"]);
    expect(quickFind(runs, "numbers").map((f) => f.text)).toEqual(["MY12 3456 7890 1234 5678", "4821 7730 1296 0045"]);
    const [box] = findIn(runs, /Maria Santos/g)[0].boxes;
    // "Billed to: " comes first on a line that starts 60 points in; the line is 82 points from the top.
    // Letter widths put "Maria" 49.4 points after the start of the line, less a little padding.
    expect(box.x).toBeGreaterThan(107);
    expect(box.x).toBeLessThan(110);
    expect(box.y).toBeGreaterThan(65);
    expect(box.y + box.h).toBeLessThan(90);
  });

  it("finds phone numbers the way people write them, and leaves other numbers alone", async () => {
    const doc = await PDFDocument.create();
    const f = await doc.embedFont(StandardFonts.Helvetica);
    const found = async (lines: string[], beside?: string, kind: "phones" | "numbers" = "phones", x = 300) => {
      const p = doc.addPage(PageSizes.A4);
      lines.forEach((t, i) => {
        p.drawText(t, { x: 60, y: 760 - i * 20, size: 12, font: f });
        if (beside) p.drawText(beside, { x, y: 760 - i * 20, size: 12, font: f });
      });
      const { doc: js } = await openJs(await doc.save());
      return quickFind(await readRuns(await js.getPage(doc.getPageCount())), kind).map((n) => n.text);
    };
    const numbers = ["(212) 555-0123", "(212)555-0123", "1 (212) 555-0123", "+1 (212) 555-0123", "212-555-0123", "1-212-555-0123", "212 555 0123", "212.555.0123", "555-0115", "020 7946 0123", "(03) 1234 5678", "012-345 6789", "0123456789", "+44 20 7946 0123"];
    expect(await found(numbers.map((n) => `Call ${n} today.`))).toEqual(numbers);
    expect(await found(["Room 12 (212) 555-0123", "Desk 4 555-0115, or 555-0116"])).toEqual(["(212) 555-0123", "555-0115", "555-0116"]);
    // Two columns: a work number next to a home number.
    expect(await found(["0123456789"], "0198765432")).toEqual(["0123456789", "0198765432"]);
    expect(await found(["(212) 555-0123"], "555-0115")).toEqual(["(212) 555-0123", "555-0115"]);
    // One number spread out over a form, with wide gaps between its parts.
    expect(await found(["012"], "345 6789", "phones", 110)).toEqual(["012 345 6789"]);
    expect(await found(["4111 1111"], "1111 1111", "numbers", 150)).toEqual(["4111 1111 1111 1111"]);
    expect(await found(["4111 1111 1111 1111", "MY12 3456 7890 1234 5678", "16/12/2026", "2026-12-16", "16.12.2026", "Totals 2025 2026", "INV-2026-0115", "1,240,500.00", "1234-5678-9012", "978-3-16-148410-0", "2025-2026"])).toEqual([]);
  });

  it("leaves no text on marked pages, keeps the others, and removes hidden details", async () => {
    const src = await invoice();
    const boxes = new Map([[1, [{ x: 100, y: 70, w: 80, h: 16 }]]]);
    const out = await buildRedacted(src, [{ page: 1, bytes: PNG, type: "png" }], boxes, { colour: "black", removeHidden: true });
    expect((await textOf(out, 1)).trim()).toBe("");
    expect(await textOf(out, 2)).toContain("Notes for Maria");
    const doc = await PDFDocument.load(out, { updateMetadata: false });
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getTitle()).toBeUndefined();
    expect(doc.getAuthor()).toBeUndefined();
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
    const kept = await PDFDocument.load(await buildRedacted(src, [{ page: 1, bytes: PNG, type: "png" }], boxes, { colour: "white", removeHidden: false }), { updateMetadata: false });
    expect(kept.getTitle()).toBe("Invoice 118");
  });
});
