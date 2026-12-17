/**
 * The document as a PDF: lays it out (layout.ts) with the PDF's own fonts, then draws each sheet with
 * pdf-lib. Text stays text you can select and search. The contents and web links can be clicked.
 * Fonts come from Excel to PDF: Carlito for sans text, the PDF's Times and Courier for serif and code,
 * Noto for Chinese, Japanese and Korean, and pictures of the words for scripts the fonts can't shape.
 */
import type { PDFDocument, PDFFont, PDFPage } from "pdf-lib";
import { FontBox, splitRuns } from "@/lib/sheet/fonts";
import type { Font } from "@/lib/sheet/types";
import { type FigureSizes, type Layout, layoutDoc, type Measure, type Style } from "./layout";
import { type Doc, plain } from "./model";

type Lib = typeof import("pdf-lib");

export const fontOf = (s: Style, size: number, color = "#1a1a1a"): Font => ({
  name: s.family === "mono" ? "Courier New" : s.family === "serif" ? "Times New Roman" : "Calibri",
  size,
  bold: s.bold,
  italic: s.italic,
  underline: false,
  strike: false,
  color,
});

const STYLES: Style[] = (["sans", "serif", "mono"] as const).flatMap((family) => [false, true].flatMap((bold) => [false, true].map((italic) => ({ family, bold, italic }))));

/** Every letter the document could draw, so the fonts carry them. */
export function docLetters(doc: Doc, today: string): string {
  const parts: string[] = [doc.title, today, "Contents Figure Untitled page document 0123456789.,:;… •-–()%"];
  for (const p of doc.pages) {
    parts.push(p.title);
    for (const b of p.blocks) {
      if ("text" in b) parts.push(plain(b.text));
      if (b.t === "ul" || b.t === "ol") parts.push(...b.items.map(plain));
      if (b.t === "table") parts.push(...b.rows.flat().map(plain));
      if (b.t === "code") parts.push(b.code);
      if ("caption" in b) parts.push(b.caption);
      if (b.t === "shot" && b.marks) parts.push(...Object.values(b.marks.notes));
    }
  }
  return [...new Set([...parts.join("")])].filter((c) => c !== "\n" && c !== "\r").join("");
}

export interface Fonts {
  box: FontBox;
  measure: Measure;
}

/** Fonts embedded in a PDF document, with a measure that uses them. */
export async function makeFonts(lib: Lib, pdf: PDFDocument, letters: string, pictureMeasure?: (text: string, font: Font, size: number) => number, fetcher?: (url: string) => Promise<Uint8Array>): Promise<Fonts> {
  const box = await FontBox.create(
    lib,
    pdf,
    STYLES.map((s) => [letters, fontOf(s, 11)] as [string, Font]),
    { measurePicture: pictureMeasure, ...(fetcher && { fetcher }) },
  );
  return { box, measure: (text, style, size) => box.width(text, fontOf(style, size), size) };
}

export interface Picture {
  /** PNG or JPG bytes. */
  bytes: Uint8Array;
  jpg?: boolean;
}

/** Draws text the fonts can't shape. */
export type PictureText = (text: string, font: Font, size: number, color: string) => Promise<{ png: Uint8Array; w: number; h: number } | null>;

const rgb = (lib: Lib, hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return lib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

export async function makePdf(
  doc: Doc,
  o: { today: string; figs: FigureSizes; pictures: (ref: string) => Promise<Picture | null>; pictureText?: PictureText; pictureMeasure?: (text: string, font: Font, size: number) => number; fetcher?: (url: string) => Promise<Uint8Array> },
): Promise<{ bytes: Uint8Array; layout: Layout }> {
  const lib = await import("pdf-lib");
  const pdf = await lib.PDFDocument.create();
  pdf.setTitle(doc.title.trim() || "Untitled document");
  pdf.setCreator("LocalTab Docs builder");
  pdf.setProducer("LocalTab");
  pdf.setCreationDate(new Date(doc.created));
  pdf.setModificationDate(new Date(doc.edited));
  const { box, measure } = await makeFonts(lib, pdf, docLetters(doc, o.today), o.pictureMeasure, o.fetcher);
  const layout = layoutDoc(doc, measure, o.figs, o.today);
  const pages: PDFPage[] = layout.sheets.map(() => pdf.addPage([layout.w, layout.h]));
  const embedded = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>> | null>();
  const H = layout.h;

  for (const [si, sheet] of layout.sheets.entries()) {
    const page = pages[si];
    for (const op of sheet.ops) {
      switch (op.k) {
        case "rect":
          page.drawRectangle({ x: op.x, y: H - op.y - op.h, width: op.w, height: op.h, ...(op.fill && { color: rgb(lib, op.fill) }), ...(op.stroke && { borderColor: rgb(lib, op.stroke), borderWidth: op.lw ?? 0.6 }) });
          break;
        case "circle":
          page.drawCircle({ x: op.cx, y: H - op.cy, size: op.r, color: rgb(lib, op.fill) });
          break;
        case "line":
          page.drawLine({ start: { x: op.x1, y: H - op.y1 }, end: { x: op.x2, y: H - op.y2 }, thickness: op.lw, color: rgb(lib, op.color), ...(op.dash && { dashArray: op.dash, lineCap: lib.LineCapStyle.Round }) });
          break;
        case "image": {
          if (!embedded.has(op.ref)) {
            const pic = await o.pictures(op.ref);
            embedded.set(op.ref, pic ? await (pic.jpg ? pdf.embedJpg(pic.bytes) : pdf.embedPng(pic.bytes)) : null);
          }
          const img = embedded.get(op.ref);
          if (img) page.drawImage(img, { x: op.x, y: H - op.y - op.h, width: op.w, height: op.h });
          break;
        }
        case "text":
          await drawText(lib, page, box, op.text, fontOf(op.style, op.size, op.color), op.x, H - op.y, o.pictureText);
          break;
        case "link": {
          const rect = [op.x, H - op.y - op.h, op.x + op.w, H - op.y];
          const action = op.href ? { A: { Type: "Action", S: "URI", URI: lib.PDFString.of(op.href) } } : op.sheet != null && pages[op.sheet] ? { Dest: [pages[op.sheet].ref, "Fit"] } : null;
          if (!action) break;
          const dict = pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: rect, Border: [0, 0, 0], ...action } as never);
          page.node.addAnnot(pdf.context.register(dict));
          break;
        }
      }
    }
  }
  return { bytes: await pdf.save(), layout };
}

async function drawText(lib: Lib, page: PDFPage, box: FontBox, text: string, font: Font, x: number, y: number, pictureText?: PictureText) {
  const color = rgb(lib, font.color);
  let along = 0;
  for (const run of splitRuns(text, font)) {
    const f: PDFFont | null = box.font(run.slot);
    const w = box.runWidth(run.text, run.slot, font, font.size);
    if (f) {
      try {
        page.drawText(run.text, { x: x + along, y, size: font.size, font: f, color });
        if (run.slot.kind === "face" && run.slot.fakeBold) page.drawText(run.text, { x: x + along + font.size * 0.035, y, size: font.size, font: f, color });
      } catch {
        // A letter the font can't show is skipped rather than stopping the whole PDF.
      }
    } else if (pictureText) {
      const pic = await pictureText(run.text, font, font.size, font.color);
      if (pic) page.drawImage(await page.doc.embedPng(pic.png), { x: x + along, y: y - font.size * 0.3, width: pic.w, height: pic.h });
    }
    along += w;
  }
}
