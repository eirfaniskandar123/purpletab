/**
 * Marks on a screenshot: arrows, boxes, numbers, text, highlight, hide and blur. The marks are kept as data,
 * drawn as SVG over the picture while you edit, and drawn into the pixels when you save. Hide and blur
 * change the picture itself, so the saved file never holds what was under them.
 */

export type Width = "thin" | "mid" | "thick";
export type RectKind = "box" | "hl" | "hide" | "blur";

export type Mark =
  | { t: "arrow"; x1: number; y1: number; x2: number; y2: number; c: string; s: Width }
  | { t: RectKind; x: number; y: number; w: number; h: number; c: string; s: Width }
  | { t: "num"; x: number; y: number; n: number; c: string }
  | { t: "text"; x: number; y: number; text: string; c: string };

export interface Marks {
  /** The picture's own size in pixels. */
  W: number;
  H: number;
  shapes: Mark[];
  /** Note text by number. */
  notes: Record<number, string>;
  /** Put the numbered notes on the picture, as a strip under it. */
  burn: boolean;
}

export type Tool = "select" | "arrow" | "box" | "num" | "text" | "hl" | "hide" | "blur";

export const COLOURS = ["#f25a18", "#e5383b", "#2f6fdf", "#13a26b", "#111111", "#ffffff"];
export const COLOUR_NAMES: Record<string, string> = { "#f25a18": "Orange", "#e5383b": "Red", "#2f6fdf": "Blue", "#13a26b": "Green", "#111111": "Black", "#ffffff": "White" };

/** Marks are drawn in Arial, which the browser can use both on screen and in a saved picture. */
export const MARK_FONT = "Arial, Helvetica, 'Liberation Sans', sans-serif";

const WID: Record<Width, number> = { thin: 4, mid: 7, thick: 11 };
/** Marks grow with the picture, so they look the same on a phone screenshot and a 4K one. */
export const kOf = (m: Pick<Marks, "W" | "H">) => Math.max(0.6, m.W / 1440);
/** The words or number on a mark use white or black, whichever reads on its colour. */
export const inkOn = (c: string) => (c.toLowerCase() === "#ffffff" ? "#111111" : "#ffffff");

export const emptyMarks = (W: number, H: number): Marks => ({ W, H, shapes: [], notes: {}, burn: false });

/** Number marks in order. */
export const numbersOf = (m: Marks) => m.shapes.filter((s): s is Extract<Mark, { t: "num" }> => s.t === "num").sort((a, b) => a.n - b.n);

/** Height of the notes strip under the picture, or 0. */
export function stripHeight(m: Marks): number {
  if (!m.burn) return 0;
  const list = numbersOf(m);
  return list.length ? Math.round((34 + list.length * 40) * kOf(m)) : 0;
}

/** A rectangle with a positive width and height. */
export function norm<T extends { x: number; y: number; w: number; h: number }>(b: T): T {
  return { ...b, x: Math.min(b.x, b.x + b.w), y: Math.min(b.y, b.y + b.h), w: Math.abs(b.w), h: Math.abs(b.h) };
}

export const nextNumber = (m: Marks) => numbersOf(m).reduce((a, s) => Math.max(a, s.n), 0) + 1;

/** Takes a mark away. Numbers after it move down one, with their notes. */
export function removeMark(m: Marks, i: number): Marks {
  const gone = m.shapes[i];
  if (!gone) return m;
  const shapes = m.shapes.filter((_, j) => j !== i);
  if (gone.t !== "num") return { ...m, shapes };
  const notes: Record<number, string> = {};
  for (const [k, t] of Object.entries(m.notes)) {
    const n = Number(k);
    if (n < gone.n) notes[n] = t;
    else if (n > gone.n) notes[n - 1] = t;
  }
  return { ...m, shapes: shapes.map((s) => (s.t === "num" && s.n > gone.n ? { ...s, n: s.n - 1 } : s)), notes };
}

/** Moves a mark by dx, dy. */
export function moveMark(s: Mark, dx: number, dy: number): Mark {
  if (s.t === "arrow") return { ...s, x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy };
  return { ...s, x: s.x + dx, y: s.y + dy };
}

/** The notes as a numbered list, for copying into a report. */
export const notesText = (m: Marks) =>
  numbersOf(m)
    .map((s) => `${s.n}. ${(m.notes[s.n] ?? "").trim()}`)
    .join("\n");

/** Width of text in pixels; the browser measures with a canvas, tests use a rough one. */
export type Measure = (text: string, px: number, weight: number) => number;
export const roughMeasure: Measure = (t, px) => [...t].length * px * 0.56;

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f1 = (n: number) => String(Math.round(n * 10) / 10);
const colour = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#f25a18");

/** One mark as SVG. With `edit`, it gets wide invisible edges to click and handles when picked. */
export function markSvg(s: Mark, i: number, m: Marks, measure: Measure, edit = false, picked = false): string {
  const k = kOf(m);
  const c = "c" in s ? colour(s.c) : "#111111";
  const g = (inner: string) => `<g data-mark="${i}"${picked ? ' data-picked=""' : ""}>${inner}</g>`;
  const handle = (h: string, x: number, y: number) => `<circle data-handle="${h}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(9 * k)}" fill="#ffffff" stroke="#2f6fdf" stroke-width="${f1(2.5 * k)}" style="cursor:grab"/>`;
  if (s.t === "arrow") {
    const sw = WID[s.s] * k;
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    const hl = Math.min(L * 0.6, sw * 4.2);
    const hw = sw * 2.6;
    const bx = s.x2 - ux * hl;
    const by = s.y2 - uy * hl;
    return g(
      `<line x1="${f1(s.x1)}" y1="${f1(s.y1)}" x2="${f1(bx)}" y2="${f1(by)}" stroke="${c}" stroke-width="${f1(sw)}" stroke-linecap="round"/>` +
        `<polygon points="${f1(s.x2)},${f1(s.y2)} ${f1(bx - uy * hw)},${f1(by + ux * hw)} ${f1(bx + uy * hw)},${f1(by - ux * hw)}" fill="${c}" stroke="${c}" stroke-width="${f1(sw * 0.4)}" stroke-linejoin="round"/>` +
        (edit ? `<line x1="${f1(s.x1)}" y1="${f1(s.y1)}" x2="${f1(s.x2)}" y2="${f1(s.y2)}" stroke="transparent" stroke-width="${f1(Math.max(24 * k, sw * 3))}" style="cursor:move"/>` : "") +
        (picked ? handle("1", s.x1, s.y1) + handle("2", s.x2, s.y2) : ""),
    );
  }
  if (s.t === "box" || s.t === "hl" || s.t === "hide" || s.t === "blur") {
    const r = norm(s);
    const box = `x="${f1(r.x)}" y="${f1(r.y)}" width="${f1(r.w)}" height="${f1(r.h)}"`;
    let body = "";
    if (s.t === "box") {
      const sw = WID[s.s] * k;
      body = `<rect ${box} rx="${f1(8 * k)}" fill="none" stroke="${c}" stroke-width="${f1(sw)}"/>` + (edit ? `<rect ${box} fill="none" stroke="transparent" stroke-width="${f1(Math.max(20 * k, sw * 3))}" style="cursor:move"/>` : "");
    } else if (s.t === "hl") body = `<rect ${box} rx="${f1(4 * k)}" fill="#ffd43b" fill-opacity="0.42" style="mix-blend-mode:multiply"/>` + (edit ? `<rect ${box} fill="transparent" style="cursor:move"/>` : "");
    // Hide and blur are already in the pixels; while editing they get an outline to grab.
    else if (edit) body = `<rect ${box} fill="transparent" stroke="#ffffff" stroke-width="${f1(2 * k)}" stroke-dasharray="${f1(8 * k)} ${f1(6 * k)}" style="cursor:move"/><rect ${box} fill="none" stroke="#111111" stroke-width="${f1(k)}" stroke-dasharray="${f1(8 * k)} ${f1(6 * k)}" stroke-dashoffset="${f1(7 * k)}"/>`;
    return body ? g(body + (picked ? handle("br", r.x + r.w, r.y + r.h) : "")) : "";
  }
  if (s.t === "num") {
    return g(
      `<circle cx="${f1(s.x)}" cy="${f1(s.y)}" r="${f1(21 * k)}" fill="${c}" stroke="#ffffff" stroke-width="${f1(3 * k)}"/>` +
        `<text x="${f1(s.x)}" y="${f1(s.y + 8 * k)}" text-anchor="middle" font-family="${MARK_FONT}" font-weight="700" font-size="${f1(23 * k)}" fill="${inkOn(c)}">${s.n}</text>` +
        (edit ? `<circle cx="${f1(s.x)}" cy="${f1(s.y)}" r="${f1(26 * k)}" fill="transparent" style="cursor:move"/>` : "") +
        (picked ? `<circle cx="${f1(s.x)}" cy="${f1(s.y)}" r="${f1(27 * k)}" fill="none" stroke="#2f6fdf" stroke-width="${f1(2.5 * k)}" stroke-dasharray="${f1(6 * k)} ${f1(4 * k)}"/>` : ""),
    );
  }
  if (s.t !== "text") return "";
  const px = 24 * k;
  const text = s.text || " ";
  const w = measure(text, px, 700) + 24 * k;
  const h = px * 1.6;
  return g(
    `<rect x="${f1(s.x)}" y="${f1(s.y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(6 * k)}" fill="${c}"${edit ? ' style="cursor:move"' : ""}/>` +
      `<text x="${f1(s.x + 12 * k)}" y="${f1(s.y + h / 2 + px * 0.36)}" font-family="${MARK_FONT}" font-weight="700" font-size="${f1(px)}" fill="${inkOn(c)}">${xml(text)}</text>` +
      (picked ? `<rect x="${f1(s.x - 5 * k)}" y="${f1(s.y - 5 * k)}" width="${f1(w + 10 * k)}" height="${f1(h + 10 * k)}" rx="${f1(8 * k)}" fill="none" stroke="#2f6fdf" stroke-width="${f1(2.5 * k)}" stroke-dasharray="${f1(6 * k)} ${f1(4 * k)}"/>` : ""),
  );
}

/** All marks as the inside of an SVG the size of the picture (plus the notes strip). */
export const marksSvg = (m: Marks, measure: Measure, edit = false, picked = -1) => m.shapes.map((s, i) => markSvg(s, i, m, measure, edit, i === picked)).join("");

/** A whole SVG of the marks, for drawing onto the picture when saving. */
export const marksDocument = (m: Marks, measure: Measure) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${m.W}" height="${m.H + stripHeight(m)}" viewBox="0 0 ${m.W} ${m.H + stripHeight(m)}">${marksSvg(m, measure)}</svg>`;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e6;
const isWidth = (v: unknown): v is Width => v === "thin" || v === "mid" || v === "thick";

/** Marks read back from storage or a saved file: anything odd is dropped. */
export function cleanMarks(v: unknown, W: number, H: number): Marks {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const shapes: Mark[] = [];
  for (const raw of Array.isArray(o.shapes) ? o.shapes.slice(0, 500) : []) {
    const s = (raw ?? {}) as Record<string, unknown>;
    const c = typeof s.c === "string" ? colour(s.c) : "#f25a18";
    const w = isWidth(s.s) ? s.s : "mid";
    if (s.t === "arrow" && isNum(s.x1) && isNum(s.y1) && isNum(s.x2) && isNum(s.y2)) shapes.push({ t: "arrow", x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, c, s: w });
    else if ((s.t === "box" || s.t === "hl" || s.t === "hide" || s.t === "blur") && isNum(s.x) && isNum(s.y) && isNum(s.w) && isNum(s.h)) shapes.push({ t: s.t, x: s.x, y: s.y, w: s.w, h: s.h, c, s: w });
    else if (s.t === "num" && isNum(s.x) && isNum(s.y) && isNum(s.n) && s.n >= 1 && s.n < 1000) shapes.push({ t: "num", x: s.x, y: s.y, n: Math.round(s.n), c });
    else if (s.t === "text" && isNum(s.x) && isNum(s.y) && typeof s.text === "string") shapes.push({ t: "text", x: s.x, y: s.y, text: s.text.slice(0, 200), c });
  }
  const notes: Record<number, string> = {};
  if (o.notes && typeof o.notes === "object")
    for (const [k, t] of Object.entries(o.notes as Record<string, unknown>)) {
      const n = Number(k);
      if (Number.isInteger(n) && n >= 1 && n < 1000 && typeof t === "string") notes[n] = t.slice(0, 5000);
    }
  return { W, H, shapes, notes, burn: o.burn === true };
}
