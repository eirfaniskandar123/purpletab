/**
 * Lays a document out on sheets of paper, in points, for the PDF. Pure: text is measured by a function
 * passed in (the PDF's own fonts in the browser, a rough one in tests), and pictures only need their size.
 *
 * Each document page starts a new sheet. Text breaks between lines, tables between rows (the header row
 * repeats), headings stay with what follows, and figures are scaled to fit. Front matter (cover and
 * contents) is counted first, so the contents can give every page number in one go.
 */
import { type Marks, numbersOf } from "@/lib/annot/annot";
import { type Block, type Doc, type Inline, isEmpty, numbering, plain, type Run } from "./model";

export interface Style {
  family: "sans" | "serif" | "mono";
  bold: boolean;
  italic: boolean;
}
export type Measure = (text: string, style: Style, size: number) => number;

export type Op =
  | { k: "text"; x: number; y: number; text: string; style: Style; size: number; color: string }
  | { k: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; lw?: number; r?: number }
  | { k: "circle"; cx: number; cy: number; r: number; fill: string }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; color: string; lw: number; dash?: number[] }
  | { k: "image"; x: number; y: number; w: number; h: number; ref: string }
  | { k: "link"; x: number; y: number; w: number; h: number; href?: string; sheet?: number };

export interface Sheet {
  kind: "cover" | "contents" | "content";
  /** The document page it belongs to (content sheets). */
  page?: number;
  ops: Op[];
}

export interface Layout {
  w: number;
  h: number;
  sheets: Sheet[];
  /** Each page and heading, with the sheet (from 0) it starts on. */
  toc: { level: 1 | 2 | 3; text: string; num: string; sheet: number }[];
}

/** Pixel sizes of the figures, by block id: screenshots, flowcharts and charts. */
export type FigureSizes = Map<string, { w: number; h: number }>;

export const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const M = 56;
const INK = "#1a1a1a";
const SUB = "#5b626d";
const RULE = "#d0d5dd";
const BODY = 11;
const LH = 1.45;
const NOTE: Record<string, [string, string]> = { note: ["#f0f4fa", "#2f6fdf"], tip: ["#edf8f1", "#13a26b"], warn: ["#fff5e5", "#d97706"] };

interface Item {
  h: number;
  ops: Op[];
  before: number;
  keepNext?: boolean;
  /** A page title or heading, for the contents. */
  anchor?: { level: 1 | 2 | 3; text: string; num: string };
  /** Table rows: the header row to repeat on a new sheet. */
  head?: Item;
  isHead?: boolean;
}

const shift = (ops: Op[], dy: number, dx = 0): Op[] =>
  ops.map((o) => {
    switch (o.k) {
      case "line":
        return { ...o, x1: o.x1 + dx, x2: o.x2 + dx, y1: o.y1 + dy, y2: o.y2 + dy };
      case "circle":
        return { ...o, cx: o.cx + dx, cy: o.cy + dy };
      default:
        return { ...o, x: o.x + dx, y: o.y + dy };
    }
  });

/* ---------- text ---------- */

interface Piece {
  text: string;
  style: Style;
  href?: string;
  space: boolean;
  br?: boolean;
}
interface Placed extends Piece {
  x: number;
  w: number;
}
export interface TextLine {
  pieces: Placed[];
  w: number;
}

const styleOf = (r: Run, base: Style): Style => (r.code ? { family: "mono", bold: false, italic: false } : { family: base.family, bold: base.bold || !!r.b, italic: base.italic || !!r.i });

/** Breaks runs into lines no wider than `max`. Long words are cut where they must be. */
export function wrapInline(runs: Inline, base: Style, size: number, max: number, measure: Measure): TextLine[] {
  const pieces: Piece[] = [];
  for (const r of runs) {
    const st = styleOf(r, base);
    for (const part of r.text.split(/(\n|[ \t]+)/)) {
      if (!part) continue;
      if (part === "\n") pieces.push({ text: "", style: st, space: false, br: true });
      else pieces.push({ text: part.replace(/\t/g, "    "), style: st, href: r.href, space: /^[ \t]+$/.test(part) });
    }
  }
  const sz = (p: Piece) => (p.style.family === "mono" ? size * 0.92 : size);
  const lines: TextLine[] = [];
  let cur: Placed[] = [];
  let x = 0;
  let pendingSpace: Piece | null = null;
  const flush = () => {
    while (cur.length && cur[cur.length - 1].space) cur.pop();
    lines.push({ pieces: cur, w: cur.length ? cur[cur.length - 1].x + cur[cur.length - 1].w : 0 });
    cur = [];
    x = 0;
    pendingSpace = null;
  };
  let i = 0;
  while (i < pieces.length) {
    const p = pieces[i];
    if (p.br) {
      flush();
      i++;
      continue;
    }
    if (p.space) {
      if (cur.length) pendingSpace = p;
      i++;
      continue;
    }
    // A word is the pieces up to the next space, which can mix styles (like a bold half).
    const word: Piece[] = [];
    while (i < pieces.length && !pieces[i].space && !pieces[i].br) word.push(pieces[i++]);
    const ws = word.map((w) => measure(w.text, w.style, sz(w)));
    const wordW = ws.reduce((a, b) => a + b, 0);
    const spaceW = pendingSpace ? measure(pendingSpace.text, pendingSpace.style, sz(pendingSpace)) : 0;
    if (cur.length && x + spaceW + wordW > max) flush();
    if (cur.length && pendingSpace) {
      cur.push({ ...pendingSpace, x, w: spaceW });
      x += spaceW;
    }
    pendingSpace = null;
    if (!cur.length && wordW > max) {
      // Too long for a line on its own: cut it letter by letter.
      for (const w of word) {
        let buf = "";
        for (const ch of w.text) {
          const t = buf + ch;
          if (x + measure(t, w.style, sz(w)) > max && (buf || cur.length)) {
            if (buf) cur.push({ ...w, text: buf, x, w: measure(buf, w.style, sz(w)) });
            flush();
            buf = ch;
          } else buf = t;
        }
        if (buf) {
          const bw = measure(buf, w.style, sz(w));
          cur.push({ ...w, text: buf, x, w: bw });
          x += bw;
        }
      }
      continue;
    }
    word.forEach((w, k) => {
      cur.push({ ...w, x, w: ws[k] });
      x += ws[k];
    });
  }
  if (cur.length || !lines.length) flush();
  return lines;
}

/** One line as drawing operations, with link areas. `y` is the top of the line. */
function lineOps(line: TextLine, x: number, y: number, size: number, lh: number, color: string, align: "left" | "right" | "center" = "left", width = 0): Op[] {
  const ops: Op[] = [];
  const dx = align === "right" ? width - line.w : align === "center" ? (width - line.w) / 2 : 0;
  const base = y + (lh - size) / 2 + size * 0.8;
  for (const p of line.pieces) {
    if (!p.text || p.space) continue;
    const s = p.style.family === "mono" ? size * 0.92 : size;
    if (p.style.family === "mono") ops.push({ k: "rect", x: x + dx + p.x - 1.5, y: base - s * 0.85, w: p.w + 3, h: s * 1.15, fill: "#eef0f3", r: 2 });
    ops.push({ k: "text", x: x + dx + p.x, y: base, text: p.text, style: p.style, size: s, color: p.href ? "#1d5fd1" : color });
    if (p.href) {
      ops.push({ k: "line", x1: x + dx + p.x, y1: base + size * 0.12, x2: x + dx + p.x + p.w, y2: base + size * 0.12, color: "#1d5fd1", lw: 0.6 });
      ops.push({ k: "link", x: x + dx + p.x, y, w: p.w, h: lh, href: p.href });
    }
  }
  return ops;
}

/* ---------- figures ---------- */

/** A small table as a chart's data: first column names, then numbers. Used for sizing only. */
const fitBox = (pw: number, ph: number, maxW: number, maxH: number, scale: number) => {
  let w = Math.min(maxW, pw * scale);
  let h = (w * ph) / pw;
  if (h > maxH) {
    h = maxH;
    w = (h * pw) / ph;
  }
  return { w, h };
};

/* ---------- the whole document ---------- */

export function layoutDoc(doc: Doc, measure: Measure, figs: FigureSizes, today: string): Layout {
  const [W, H] = PAPER[doc.settings.paper];
  const S = doc.settings;
  const fam: Style["family"] = S.font === "serif" ? "serif" : "sans";
  const R: Style = { family: fam, bold: false, italic: false };
  const Bd: Style = { family: fam, bold: true, italic: false };
  const It: Style = { family: fam, bold: false, italic: true };
  const CW = W - M * 2;
  const top = M;
  const bottom = H - M - (S.pageNums ? 18 : 0);
  const avail = bottom - top;
  const N = numbering(doc);

  const textItems = (runs: Inline, o: { style?: Style; size?: number; x?: number; width?: number; color?: string; before?: number; first?: (y: number, lh: number) => Op[]; bg?: (y: number, h: number, i: number, n: number) => Op[]; pad?: [number, number] }): Item[] => {
    const size = o.size ?? BODY;
    const lh = size * LH;
    const x = o.x ?? 0;
    const width = o.width ?? CW - x;
    const lines = wrapInline(runs, o.style ?? R, size, width, measure);
    const [pt, pb] = o.pad ?? [0, 0];
    return lines.map((ln, i) => {
      const extraTop = i === 0 ? pt : 0;
      const extraBot = i === lines.length - 1 ? pb : 0;
      const h = lh + extraTop + extraBot;
      const ops: Op[] = [...(o.bg?.(0, h, i, lines.length) ?? []), ...(i === 0 && o.first ? o.first(extraTop, lh) : []), ...lineOps(ln, x, extraTop, size, lh, o.color ?? INK)];
      return { h, ops, before: i === 0 ? (o.before ?? 0) : 0 };
    });
  };

  const blockItems = (b: Block): Item[] => {
    if (isEmpty(b)) return [];
    switch (b.t) {
      case "p":
        return textItems(b.text, { before: 8 });
      case "h2":
      case "h3": {
        const num = S.numbers ? N.heads.get(b.id) : undefined;
        const size = b.t === "h2" ? 15 : 12.5;
        const runs: Inline = [...(num ? [{ text: `${num}  `, b: true }] : []), ...b.text.map((r) => ({ ...r, b: true }))];
        const items = textItems(runs, { style: Bd, size, before: b.t === "h2" ? 18 : 12 });
        items.forEach((it) => (it.keepNext = true));
        items[0].anchor = { level: b.t === "h2" ? 2 : 3, text: plain(b.text).trim(), num: N.heads.get(b.id) ?? "" };
        return items;
      }
      case "note": {
        const [fill, edge] = NOTE[b.kind];
        return textItems(b.text, {
          before: 10,
          x: 14,
          width: CW - 26,
          pad: [8, 8],
          bg: (y, h, i, n) => [
            { k: "rect", x: 0, y, w: CW, h: h + (i < n - 1 ? 0.5 : 0), fill },
            { k: "rect", x: 0, y, w: 3, h: h + (i < n - 1 ? 0.5 : 0), fill: edge },
          ],
        });
      }
      case "ul":
      case "ol": {
        const out: Item[] = [];
        b.items.forEach((it, k) => {
          if (!plain(it).trim()) return;
          const marker = b.t === "ul" ? "•" : `${k + 1}.`;
          out.push(
            ...textItems(it, {
              x: 20,
              before: k === 0 ? 8 : 3,
              first: (y, lh) => [{ k: "text", x: b.t === "ul" ? 6 : 0, y: y + (lh - BODY) / 2 + BODY * 0.8, text: marker, style: R, size: BODY, color: INK }],
            }),
          );
        });
        return out;
      }
      case "code": {
        const size = 9.5;
        const lh = size * 1.45;
        const lines = b.code.replace(/\s+$/, "").split("\n");
        return lines.map((l, i) => {
          const pt = i === 0 ? 8 : 0;
          const pb = i === lines.length - 1 ? 8 : 0;
          const h = lh + pt + pb;
          const wrapped = wrapInline([{ text: l, code: true }], R, size / 0.92, CW - 20, measure);
          const ops: Op[] = [{ k: "rect", x: 0, y: 0, w: CW, h: h + (i < lines.length - 1 ? 0.5 : 0), fill: "#f5f6f8" }];
          // Code doesn't wrap; a line too long is cut at the edge.
          const first = wrapped[0];
          for (const p of first?.pieces ?? []) if (!p.space) ops.push({ k: "text", x: 10 + p.x, y: pt + (lh - size) / 2 + size * 0.8, text: p.text, style: { family: "mono", bold: false, italic: false }, size, color: INK });
          return { h, ops, before: i === 0 ? 10 : 0 };
        });
      }
      case "hr":
        return [{ h: 12, before: 8, ops: [{ k: "line", x1: 0, y1: 6, x2: CW, y2: 6, color: RULE, lw: 0.8 }] }];
      case "table": {
        const cols = Math.max(1, ...b.rows.map((r) => r.length));
        // Columns share the width by how much text they hold, within limits.
        const want = Array.from({ length: cols }, (_, c) => Math.max(40, ...b.rows.map((r) => Math.min(220, measure(plain(r[c] ?? []), R, 10) + 14))));
        const sum = want.reduce((a, x) => a + x, 0);
        const cw = want.map((x) => (x / sum) * CW);
        const size = 10;
        const lh = size * 1.4;
        let head: Item | undefined;
        const items: Item[] = b.rows.map((row, ri) => {
          const isHead = b.head && ri === 0;
          const cells = cw.map((w, c) => wrapInline(row[c] ?? [], isHead ? Bd : R, size, w - 12, measure));
          const h = Math.max(1, ...cells.map((l) => l.length)) * lh + 10;
          const ops: Op[] = [];
          if (isHead) ops.push({ k: "rect", x: 0, y: 0, w: CW, h, fill: "#f2f4f7" });
          let x = 0;
          cells.forEach((lines, c) => {
            lines.forEach((ln, li) => ops.push(...lineOps(ln, x + 6, 5 + li * lh, size, lh, INK)));
            x += cw[c];
          });
          ops.push({ k: "line", x1: 0, y1: h, x2: CW, y2: h, color: RULE, lw: isHead ? 1 : 0.6 });
          if (ri === 0) ops.push({ k: "line", x1: 0, y1: 0, x2: CW, y2: 0, color: RULE, lw: 1 });
          const it: Item = { h, ops, before: ri === 0 ? 12 : 0, isHead };
          if (isHead) head = it;
          return it;
        });
        for (const it of items) if (!it.isHead && head) it.head = { ...head, ops: [...head.ops, { k: "line", x1: 0, y1: 0, x2: CW, y2: 0, color: RULE, lw: 1 }] };
        return items;
      }
      case "shot":
      case "flow":
      case "chart": {
        const px = figs.get(b.id);
        if (!px) return [];
        const n = N.figures.get(b.id);
        // Screenshots are usually taken at twice the screen's size; flowcharts and charts come in at three times.
        const scale = b.t === "shot" ? 0.75 : 0.25;
        const capRuns: Inline = [{ text: `Figure ${n}.`, b: true }, ...(b.caption.trim() ? [{ text: ` ${b.caption.trim()}` }] : [])];
        const capLines = wrapInline(capRuns, It, 9.5, CW, measure);
        const capH = capLines.length * 9.5 * 1.4 + 6;
        const box = fitBox(px.w, px.h, CW, avail - capH - 20, scale);
        const x = (CW - box.w) / 2;
        const ops: Op[] = [{ k: "image", x, y: 0, w: box.w, h: box.h, ref: b.id }];
        if (b.t === "shot") ops.push({ k: "rect", x, y: 0, w: box.w, h: box.h, stroke: RULE, lw: 0.6 });
        capLines.forEach((ln, i) => ops.push(...lineOps(ln, 0, box.h + 6 + i * 9.5 * 1.4, 9.5, 9.5 * 1.4, SUB, "center", CW)));
        const items: Item[] = [{ h: box.h + capH, ops, before: 14 }];
        if (b.t === "shot" && b.showNotes && b.marks) items.push(...noteItems(b.marks));
        return items;
      }
    }
  };

  const noteItems = (m: Marks): Item[] => {
    const out: Item[] = [];
    numbersOf(m).forEach((s, k) => {
      const t = (m.notes[s.n] ?? "").trim();
      if (!t) return;
      out.push(
        ...textItems([{ text: t }], {
          x: 24,
          size: 10,
          before: k === 0 ? 4 : 3,
          first: (y, lh) => [
            { k: "circle", cx: 9, cy: y + lh / 2, r: 8, fill: s.c },
            { k: "text", x: s.n > 9 ? 4.4 : 6.8, y: y + lh / 2 + 3.2, text: String(s.n), style: Bd, size: 8.5, color: s.c.toLowerCase() === "#ffffff" ? INK : "#ffffff" },
          ],
        }),
      );
    });
    return out;
  };

  /* Lay out the content sheets. */
  const content: Sheet[] = [];
  const toc: { level: 1 | 2 | 3; text: string; num: string; sheet: number }[] = [];
  doc.pages.forEach((p, pi) => {
    const items: Item[] = [];
    const title = p.title.trim() || "Untitled page";
    const titleRuns: Inline = [...(S.numbers ? [{ text: `${pi + 1}  `, b: true }] : []), { text: title, b: true }];
    const tItems = textItems(titleRuns, { style: Bd, size: 20, before: 0 });
    tItems.forEach((t) => (t.keepNext = true));
    tItems[0].anchor = { level: 1, text: title, num: String(pi + 1) };
    tItems[tItems.length - 1].ops.push({ k: "line", x1: 0, y1: tItems[tItems.length - 1].h + 6, x2: CW, y2: tItems[tItems.length - 1].h + 6, color: RULE, lw: 0.8 });
    tItems[tItems.length - 1].h += 10;
    items.push(...tItems);
    for (const b of p.blocks) items.push(...blockItems(b));

    let sheet: Sheet = { kind: "content", page: pi, ops: [] };
    content.push(sheet);
    let y = 0;
    const room = (it: Item) => (y === 0 ? 0 : it.before) + it.h;
    items.forEach((it, k) => {
      let need = room(it);
      // Headings bring the first line of what follows with them.
      if (it.keepNext) {
        let j = k + 1;
        while (j < items.length && items[j].keepNext) need += items[j++].h;
        if (j < items.length) need += items[j].before + Math.min(items[j].h, 60);
      }
      if (y + need > avail && y > 0) {
        sheet = { kind: "content", page: pi, ops: [] };
        content.push(sheet);
        y = 0;
        if (it.head && !it.isHead) {
          sheet.ops.push(...shift(it.head.ops, top + y, M));
          y += it.head.h;
        }
      }
      const gap = y === 0 ? 0 : it.before;
      if (it.anchor) toc.push({ ...it.anchor, sheet: content.length - 1 });
      sheet.ops.push(...shift(it.ops, top + y + gap, M));
      y += gap + it.h;
    });
  });

  /* Front matter: a cover and the contents, then the content sheets after them. */
  const ENTRY = 19;
  const perSheet = Math.max(1, Math.floor((avail - 50) / ENTRY));
  const tocSheets = S.contents ? Math.max(1, Math.ceil(toc.length / perSheet)) : 0;
  const front = (S.cover ? 1 : 0) + tocSheets;
  const sheets: Sheet[] = [];
  if (S.cover) {
    const ops: Op[] = [];
    const lines = wrapInline([{ text: doc.title.trim() || "Untitled document", b: true }], Bd, 30, CW, measure);
    let y = H * 0.36;
    ops.push({ k: "rect", x: M, y: y - 28, w: 48, h: 5, fill: "#f25a18" });
    for (const ln of lines) {
      ops.push(...lineOps(ln, M, y, 30, 30 * 1.2, INK));
      y += 30 * 1.2;
    }
    ops.push(...lineOps(wrapInline([{ text: today }], R, 12, CW, measure)[0], M, y + 14, 12, 18, SUB));
    sheets.push({ kind: "cover", ops });
  }
  for (let s = 0; s < tocSheets; s++) {
    const ops: Op[] = [];
    let y = top;
    if (s === 0) {
      ops.push(...lineOps(wrapInline([{ text: "Contents", b: true }], Bd, 20, CW, measure)[0], M, y, 20, 29, INK));
      y += 50;
    }
    for (const e of toc.slice(s * perSheet, (s + 1) * perSheet)) {
      const indent = e.level === 1 ? 0 : e.level === 2 ? 18 : 36;
      const st = e.level === 1 ? Bd : R;
      const size = e.level === 1 ? 11 : 10.5;
      const pageNo = String(front + e.sheet + 1);
      const pw = measure(pageNo, R, size);
      const label = `${S.numbers && e.num ? `${e.num}  ` : ""}${e.text}`;
      const maxW = CW - indent - pw - 30;
      let text = label;
      if (measure(text, st, size) > maxW) {
        while (text && measure(`${text}…`, st, size) > maxW) text = text.slice(0, -1);
        text = `${text.trimEnd()}…`;
      }
      const tw = measure(text, st, size);
      const base = y + ENTRY * 0.68;
      ops.push({ k: "text", x: M + indent, y: base, text, style: st, size, color: INK });
      ops.push({ k: "line", x1: M + indent + tw + 6, y1: base, x2: M + CW - pw - 6, y2: base, color: "#9aa1ab", lw: 0.7, dash: [0.7, 2.6] });
      ops.push({ k: "text", x: M + CW - pw, y: base, text: pageNo, style: R, size, color: INK });
      ops.push({ k: "link", x: M + indent, y, w: CW - indent, h: ENTRY, sheet: front + e.sheet });
      y += ENTRY;
    }
    sheets.push({ kind: "contents", ops });
  }
  sheets.push(...content);
  // Links to pages count from the start of the PDF.
  const tocOut = toc.map((e) => ({ ...e, sheet: front + e.sheet }));

  if (S.pageNums) {
    const title = doc.title.trim();
    sheets.forEach((sh, i) => {
      if (sh.kind === "cover") return;
      const y = H - M + 4;
      const n = String(i + 1);
      const nw = measure(n, R, 9);
      sh.ops.push({ k: "line", x1: M, y1: y - 12, x2: W - M, y2: y - 12, color: "#e4e7ec", lw: 0.6 });
      if (title) {
        let t = title;
        while (t && measure(t, R, 9) > CW - nw - 30) t = t.slice(0, -1);
        sh.ops.push({ k: "text", x: M, y, text: t === title ? t : `${t}…`, style: R, size: 9, color: SUB });
      }
      sh.ops.push({ k: "text", x: W - M - nw, y, text: n, style: R, size: 9, color: SUB });
    });
  }
  return { w: W, h: H, sheets, toc: tocOut };
}
