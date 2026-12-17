/**
 * Charts from CSV: bar, line, scatter, box and histogram charts drawn as SVG at a journal or slide size.
 * The SVG is the figure: the page shows it, and the PNG and SVG downloads are made from it.
 */
import { tQuantile } from "@/lib/research/stats";
import type { Table } from "./csv";

export type ChartType = "bar" | "line" | "scatter" | "box" | "hist";
export type Agg = "mean" | "median" | "sum" | "count";
export type ErrorBars = "none" | "sd" | "se" | "ci";
export type ChartSize = "one" | "two" | "slide";
export type KeyPlace = "right" | "top" | "none";

export interface ChartOptions {
  type: ChartType;
  x: string;
  y: string;
  /** Colour by this column, or "" for none. */
  group: string;
  agg: Agg;
  err: ErrorBars;
  trend: boolean;
  points: boolean;
  bins: number;
  title: string;
  xLabel: string;
  yLabel: string;
  size: ChartSize;
  grey: boolean;
  serif: boolean;
  /** Text size in points. */
  pt: number;
  key: KeyPlace;
  grid: boolean;
}

export const SIZES: Record<ChartSize, { mm: [number, number]; pt: number; note: string }> = {
  one: { mm: [85, 64], pt: 8, note: "fits one column of a journal page" },
  two: { mm: [175, 95], pt: 9, note: "fits the full width of a journal page" },
  slide: { mm: [254, 142.9], pt: 16, note: "fills a 16:9 slide" },
};

/** Colours that stay apart for colour-blind readers, in a fixed order. */
export const COLOURS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export const GREYS = ["#1f1f1f", "#8c8c8c", "#c4c4c4", "#555555", "#a9a9a9", "#3a3a3a"];
const SHAPES = ["circle", "square", "triangle", "diamond"] as const;
const INK = "#1a1a1a";
const SUB = "#555555";

export interface Column {
  name: string;
  vals: string[];
  nums: number[];
  numeric: boolean;
  distinct: number;
}

/** Reads "1,234.5" and "−3" too. */
const toNum = (v: string) => {
  const t = v.trim().replace(/−/g, "-").replace(/,(?=\d{3}(\D|$))/g, "");
  return t === "" ? NaN : Number(t);
};

export function columns(t: Table): Column[] {
  return t.headers.map((name, i) => {
    const vals = t.rows.map((r) => (r[i] ?? "").trim());
    const nums = vals.map(toNum);
    let filled = 0;
    let good = 0;
    for (let k = 0; k < vals.length; k++) {
      if (vals[k] === "") continue;
      filled++;
      if (Number.isFinite(nums[k])) good++;
    }
    return { name, vals, nums, numeric: filled > 0 && good === filled, distinct: new Set(vals).size };
  });
}

/** "Height_cm" → "Height (cm)". */
export function niceLabel(name: string): string {
  const m = /^(.*?)[_ ]\(?(cm|mm|m|km|kg|g|mg|ml|l|s|ms|min|h|hours|days|pct|percent|usd|rm)\)?$/i.exec(name.trim());
  const base = (m ? m[1] : name).replace(/_/g, " ").trim();
  const unit = m ? (/^(pct|percent)$/i.test(m[2]) ? "%" : m[2]) : "";
  const b = base.charAt(0).toUpperCase() + base.slice(1);
  return unit ? `${b} (${unit})` : b;
}

/** Sensible columns for each chart type: numbers up, words across for bars and boxes. */
export function pickColumns(cols: Column[], type: ChartType): { x: string; y: string; group: string } {
  const num = cols.filter((c) => c.numeric);
  const cat = cols.filter((c) => !c.numeric && c.distinct <= 40);
  const fewNum = num.filter((c) => c.distinct <= 40);
  const groupBy = (not: string[]) => cols.find((c) => !not.includes(c.name) && !c.numeric && c.distinct >= 2 && c.distinct <= 8)?.name ?? "";
  if (type === "hist") return { x: "", y: num[0]?.name ?? "", group: "" };
  if (type === "scatter") {
    const [a, b] = num.filter((c) => c.distinct > 8).length >= 2 ? num.filter((c) => c.distinct > 8) : num;
    return { x: a?.name ?? "", y: (b ?? a)?.name ?? "", group: groupBy([a?.name ?? "", b?.name ?? ""]) };
  }
  if (type === "line") {
    const x = fewNum[0] ?? num[0] ?? cat[0];
    const y = num.find((c) => c !== x && c.distinct > 8) ?? num.find((c) => c !== x);
    return { x: x?.name ?? "", y: y?.name ?? "", group: groupBy([x?.name ?? "", y?.name ?? ""]) };
  }
  const x = cat[0] ?? fewNum[0] ?? cols[0];
  const y = num.find((c) => c !== x && c.distinct > 8) ?? num.find((c) => c !== x);
  return { x: x?.name ?? "", y: y?.name ?? "", group: type === "bar" ? groupBy([x?.name ?? "", y?.name ?? ""]) : "" };
}

/* ---------- numbers ---------- */

interface Stats {
  n: number;
  mean: number;
  sd: number;
  se: number;
  ci: number;
  median: number;
  sum: number;
  q1: number;
  q3: number;
  min: number;
  max: number;
  sorted: number[];
}
const quant = (s: number[], p: number) => {
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
};
export function stats(v: number[]): Stats {
  const n = v.length;
  const sorted = [...v].sort((a, b) => a - b);
  const sum = v.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const se = n > 0 ? sd / Math.sqrt(n) : 0;
  return { n, mean, sd, se, ci: n > 1 ? tQuantile(0.975, n - 1) * se : 0, median: quant(sorted, 0.5), sum, q1: quant(sorted, 0.25), q3: quant(sorted, 0.75), min: sorted[0], max: sorted[n - 1], sorted };
}

/** Round tick values from lo to hi, about n of them. */
export function ticks(lo: number, hi: number, n = 5): { t: number[]; lo: number; hi: number; step: number } {
  if (!(hi > lo)) {
    const pad = Math.abs(lo) > 0 ? Math.abs(lo) * 0.1 : 1;
    lo -= pad;
    hi += pad;
  }
  const raw = (hi - lo) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw * 0.999) ?? 10 * p;
  const a = Math.floor(lo / step + 1e-9) * step;
  const b = Math.ceil(hi / step - 1e-9) * step;
  const t: number[] = [];
  for (let k = 0; a + k * step <= b + step / 2; k++) t.push(Number((a + k * step).toFixed(10)));
  return { t, lo: a, hi: b, step };
}
const fmtTick = (x: number, step: number) => {
  const d = step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step) - 1e-9));
  return x.toFixed(d).replace("-", "−");
};
const r3 = (x: number) => (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2)).replace("-", "−");
const xml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const f1 = (n: number) => Number(n.toFixed(2));

export interface Chart {
  svg: string;
  /** Size in CSS pixels (96 per inch). */
  w: number;
  h: number;
  mm: [number, number];
  /** Why nothing could be drawn. */
  problem?: string;
  /** Rows left out because a value was missing or not a number. */
  skipped: number;
}

const AGG_NAME: Record<Agg, string> = { mean: "Mean", median: "Median", sum: "Sum", count: "Count" };
const ERR_NAME: Record<ErrorBars, string> = { none: "", sd: "SD", se: "SE", ci: "95% CI" };

export function drawChart(table: Table, o: ChartOptions): Chart {
  const SZ = SIZES[o.size];
  const W = Math.round((SZ.mm[0] / 25.4) * 96);
  const H = Math.round((SZ.mm[1] / 25.4) * 96);
  const base: Omit<Chart, "svg"> = { w: W, h: H, mm: SZ.mm, skipped: 0 };
  const fail = (problem: string): Chart => ({ ...base, svg: "", problem });
  const cols = columns(table);
  const col = (n: string) => cols.find((c) => c.name === n);
  const t = o.type;
  const Y = col(o.y);
  const X = t === "hist" ? undefined : col(o.x);
  const G = t === "hist" || !o.group ? undefined : col(o.group);
  if (!cols.length || !table.rows.length) return fail("Add some data to draw a chart.");
  if (!Y) return fail("Pick a column of numbers to draw.");
  if (!Y.numeric) return fail(`${o.y} has words in it. Pick a column of numbers to draw.`);
  if (t !== "hist" && !X) return fail("Pick a column to go across.");
  if (t === "scatter" && !X!.numeric) return fail(`A scatter chart needs numbers across too, and ${o.x} has words in it.`);

  const fs = (o.pt * 96) / 72;
  const PAL = o.grey ? GREYS : COLOURS;
  const all = table.rows.map((_, i) => i);
  const rows = all.filter((i) => Number.isFinite(Y.nums[i]) && (t === "hist" || (X!.vals[i] !== "" && (t !== "scatter" || Number.isFinite(X!.nums[i])))));
  base.skipped = all.length - rows.length;
  if (!rows.length) return fail("There are no numbers to draw in these columns.");
  const gName = (i: number) => (G ? G.vals[i] || "(blank)" : "");
  const groups = [...new Set(rows.map(gName))];
  if (groups.length > 12) return fail(`${o.group} has ${groups.length} different values. Colour by a column with 12 or fewer.`);
  const colorOf = (g: string) => PAL[Math.max(0, groups.indexOf(g)) % PAL.length];
  const shapeOf = (g: string) => SHAPES[Math.max(0, groups.indexOf(g)) % SHAPES.length];
  const mr = Math.max(2.6, fs * 0.36);
  const marker = (x: number, y: number, g: string, tip: string) => {
    const c = colorOf(g);
    const sh = shapeOf(g);
    const r = mr;
    const a = `fill="${c}" stroke="#fff" stroke-width="1"${tip ? ` data-tip="${xml(tip)}"` : ""}`;
    if (sh === "square") return `<rect x="${f1(x - r * 0.9)}" y="${f1(y - r * 0.9)}" width="${f1(r * 1.8)}" height="${f1(r * 1.8)}" ${a}/>`;
    if (sh === "triangle") return `<path d="M${f1(x)} ${f1(y - r * 1.15)}L${f1(x + r * 1.05)} ${f1(y + r * 0.75)}L${f1(x - r * 1.05)} ${f1(y + r * 0.75)}Z" ${a}/>`;
    if (sh === "diamond") return `<path d="M${f1(x)} ${f1(y - r * 1.2)}L${f1(x + r * 1.05)} ${f1(y)}L${f1(x)} ${f1(y + r * 1.2)}L${f1(x - r * 1.05)} ${f1(y)}Z" ${a}/>`;
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" ${a}/>`;
  };

  /* the numbers to draw */
  const errOn = (t === "bar" || t === "line") && o.agg === "mean" && o.err !== "none";
  const errOf = (s: Stats) => (errOn ? s[o.err as "sd" | "se" | "ci"] : 0);
  const valOf = (s: Stats) => (o.agg === "count" ? s.n : s[o.agg]);
  type Pt = { xv: string; s: Stats; v: number[] };
  let xs: string[] = [];
  let xNumeric = false;
  let yLo = Infinity;
  let yHi = -Infinity;
  let xLo = Infinity;
  let xHi = -Infinity;
  const fold = (v: number) => {
    yLo = Math.min(yLo, v);
    yHi = Math.max(yHi, v);
  };
  const series: { g: string; pts: Pt[] }[] = [];
  const scatter: { g: string; pts: { x: number; y: number }[]; a?: number; b?: number; r?: number }[] = [];
  let hist: { edges: number[]; counts: number[] } | null = null;
  const legendExtra: Record<string, string> = {};

  if (t === "bar" || t === "line" || t === "box") {
    xNumeric = t === "line" && X!.numeric;
    xs = [...new Set(rows.map((i) => X!.vals[i]))];
    if (X!.numeric) xs.sort((a, b) => toNum(a) - toNum(b));
    if (xs.length > 60) return fail(`${o.x} has ${xs.length} different values, too many to draw across. Pick a column with fewer.`);
    for (const g of groups) {
      const by = new Map<string, number[]>();
      for (const i of rows) if (gName(i) === g) by.set(X!.vals[i], [...(by.get(X!.vals[i]) ?? []), Y.nums[i]]);
      const pts = xs.filter((xv) => by.has(xv)).map((xv) => ({ xv, v: by.get(xv)!, s: stats(by.get(xv)!) }));
      series.push({ g, pts });
      for (const p of pts) {
        if (t === "box") {
          fold(p.s.min);
          fold(p.s.max);
        } else {
          const v = valOf(p.s);
          const e = errOf(p.s);
          fold(v - e);
          fold(v + e);
        }
      }
    }
    if (t === "bar") {
      yLo = Math.min(0, yLo);
      yHi = Math.max(0, yHi);
    }
    if (xNumeric) {
      xLo = Math.min(...xs.map(toNum));
      xHi = Math.max(...xs.map(toNum));
    }
  } else if (t === "scatter") {
    xNumeric = true;
    for (const g of groups) {
      const pts = rows.filter((i) => gName(i) === g).map((i) => ({ x: X!.nums[i], y: Y.nums[i] }));
      const s: (typeof scatter)[number] = { g, pts };
      for (const p of pts) {
        fold(p.y);
        xLo = Math.min(xLo, p.x);
        xHi = Math.max(xHi, p.x);
      }
      if (o.trend && pts.length >= 3) {
        const n = pts.length;
        const mx = pts.reduce((a, p) => a + p.x, 0) / n;
        const my = pts.reduce((a, p) => a + p.y, 0) / n;
        let sxy = 0;
        let sxx = 0;
        let syy = 0;
        for (const p of pts) {
          sxy += (p.x - mx) * (p.y - my);
          sxx += (p.x - mx) ** 2;
          syy += (p.y - my) ** 2;
        }
        if (sxx > 0 && syy > 0) {
          s.b = sxy / sxx;
          s.a = my - s.b * mx;
          s.r = sxy / Math.sqrt(sxx * syy);
          if (g) legendExtra[g] = ` (r = ${s.r.toFixed(2).replace("-", "−")})`;
        }
      }
      scatter.push(s);
    }
  } else {
    const v = rows.map((i) => Y.nums[i]);
    const s = stats(v);
    const bins = Math.max(2, Math.min(60, Math.round(o.bins)));
    const raw = (s.max - s.min) / bins || 1;
    const p10 = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * p10).find((x) => x >= raw * 0.75) ?? 10 * p10;
    const lo0 = Math.floor(s.min / step + 1e-9) * step;
    // The last bar includes the largest value, as spreadsheets do.
    const nb = Math.max(1, Math.ceil((s.max - lo0) / step - 1e-9));
    const edges = Array.from({ length: nb + 1 }, (_, k) => Number((lo0 + k * step).toFixed(10)));
    const counts = new Array<number>(nb).fill(0);
    for (const x of v) counts[Math.min(nb - 1, Math.max(0, Math.floor((x - lo0) / step + 1e-9)))]++;
    hist = { edges, counts };
    xNumeric = true;
    xLo = edges[0];
    xHi = edges[nb];
    yLo = 0;
    yHi = Math.max(...counts);
  }

  const yt = ticks(yLo, yHi);
  let xt = xNumeric ? ticks(xLo, xHi, t === "hist" ? 5 : 6) : null;
  if (t === "hist" && xt) xt = { ...xt, lo: xLo, hi: xHi, t: xt.t.filter((v) => v >= xLo - 1e-9 && v <= xHi + 1e-9) };

  /* layout */
  const title = o.title.trim();
  const xl = o.xLabel.trim();
  const yl = o.yLabel.trim();
  const hasKey = groups.length > 1 || (t === "scatter" && !!groups[0] && o.trend);
  const key = hasKey ? o.key : "none";
  const cw = fs * 0.52;
  const names = groups.map((g) => g + (legendExtra[g] ?? ""));
  const keyW = key === "right" ? Math.max(...names.map((n) => n.length)) * cw + fs * 2.6 : 0;
  const yTickW = Math.max(...yt.t.map((v) => fmtTick(v, yt.step).length)) * cw;
  const keyRows: number[][] = [];
  if (key === "top") {
    let line: number[] = [];
    let w = 0;
    names.forEach((n, i) => {
      const iw = n.length * cw + fs * 2.6;
      if (w + iw > W - fs * 2 && line.length) {
        keyRows.push(line);
        line = [];
        w = 0;
      }
      line.push(i);
      w += iw;
    });
    if (line.length) keyRows.push(line);
  }
  const mT = (title ? fs * 2.1 : fs * 0.9) + keyRows.length * fs * 1.5;
  const mL = yTickW + fs * 0.7 + (yl ? fs * 1.5 : 0) + 2;
  const mR = key === "right" ? keyW + fs * 0.4 : fs * 1.1;
  const band0 = !xNumeric ? (W - mL - mR) / Math.max(1, xs.length) : 0;
  const tight = !xNumeric && xs.some((x) => x.length * cw > band0 * 0.95);
  const mB = fs * 1.7 + (xl ? fs * 1.45 : 0) + (tight ? fs * 1.0 : 0);
  const pw = W - mL - mR;
  const ph = H - mT - mB;
  if (pw < 40 || ph < 30) return fail("The text is too big for this size. Make the text smaller or the chart bigger.");
  const sy = (v: number) => mT + ph - ((v - yt.lo) / (yt.hi - yt.lo)) * ph;
  const xpad = xt && t !== "hist" ? (xt.hi - xt.lo) * 0.04 : 0;
  const sx = (v: number) => (xt ? mL + ((v - xt.lo + xpad) / (xt.hi - xt.lo + 2 * xpad)) * pw : 0);
  const band = !xNumeric ? pw / Math.max(1, xs.length) : 0;
  const bx = (k: number) => mL + band * k + band / 2;
  const out: string[] = [];
  const text = (x: number, y: number, s: string, a: { fs?: number; c?: string; anchor?: string; bold?: boolean; rot?: boolean } = {}) =>
    `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(a.fs ?? fs)}" fill="${a.c ?? INK}"${a.anchor ? ` text-anchor="${a.anchor}"` : ""}${a.bold ? ' font-weight="700"' : ""}${a.rot ? ` transform="rotate(-90 ${f1(x)} ${f1(y)})"` : ""}>${xml(s)}</text>`;
  const line = (x1: number, y1: number, x2: number, y2: number, c = INK, w = 0.75) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}"/>`;

  if (title) out.push(text(mL, fs * 1.3, title, { bold: true, fs: fs * 1.1 }));
  if (o.grid) for (const v of yt.t) out.push(line(mL, sy(v), mL + pw, sy(v), "#e3e3e3"));
  for (const v of yt.t) {
    out.push(line(mL - fs * 0.3, sy(v), mL, sy(v)));
    out.push(text(mL - fs * 0.45, sy(v) + fs * 0.35, fmtTick(v, yt.step), { anchor: "end" }));
  }
  out.push(line(mL, mT, mL, mT + ph));
  out.push(line(mL, mT + ph, mL + pw, mT + ph));
  const zero = t === "bar" ? sy(Math.max(yt.lo, Math.min(0, yt.hi))) : mT + ph;
  if (t === "bar" && Math.abs(zero - (mT + ph)) > 0.5) out.push(line(mL, zero, mL + pw, zero));
  if (xt)
    for (const v of xt.t) {
      out.push(line(sx(v), mT + ph, sx(v), mT + ph + fs * 0.3));
      out.push(text(sx(v), mT + ph + fs * 1.3, fmtTick(v, xt.step), { anchor: "middle" }));
    }
  else
    xs.forEach((x, k) => {
      const low = tight && k % 2 === 1;
      out.push(text(bx(k), mT + ph + fs * 1.3 + (low ? fs * 1.0 : 0), x, { anchor: "middle" }));
      if (low) out.push(line(bx(k), mT + ph, bx(k), mT + ph + fs * 0.45, INK, 0.5));
    });
  if (xl) out.push(text(mL + pw / 2, H - fs * 0.45, xl, { anchor: "middle" }));
  if (yl) out.push(text(fs * 1.05, mT + ph / 2, yl, { anchor: "middle", rot: true }));

  const errName = ERR_NAME[o.err];
  const cap = fs * 0.32;
  const whisker = (x: number, y1: number, y2: number, c: string) => `<path d="M${f1(x)} ${f1(y1)}V${f1(y2)}M${f1(x - cap)} ${f1(y1)}H${f1(x + cap)}M${f1(x - cap)} ${f1(y2)}H${f1(x + cap)}" stroke="${c}" stroke-width="1" fill="none"/>`;
  const tipOf = (g: string, xv: string, s: Stats) => {
    const v = valOf(s);
    const e = errOf(s);
    return `${g ? `${g}\n` : ""}${o.x}: ${xv}\n${AGG_NAME[o.agg]}: ${r3(v)}${e ? `, ${errName} ${r3(e)}` : ""}\nn = ${s.n}`;
  };

  if (t === "bar") {
    const ng = series.length;
    const inner = band * 0.78;
    const bw = Math.max(1, (inner - (ng - 1) * 2) / ng);
    series.forEach((s, gi) =>
      s.pts.forEach((p) => {
        const k = xs.indexOf(p.xv);
        const x0 = mL + band * k + (band - inner) / 2 + gi * (bw + 2);
        const v = valOf(p.s);
        const e = errOf(p.s);
        const y = sy(v);
        out.push(`<rect x="${f1(x0)}" y="${f1(Math.min(y, zero))}" width="${f1(bw)}" height="${f1(Math.abs(zero - y))}" fill="${colorOf(s.g)}" data-tip="${xml(tipOf(s.g, p.xv, p.s))}"/>`);
        if (e) out.push(whisker(x0 + bw / 2, sy(v - e), sy(v + e), INK));
      }),
    );
  } else if (t === "line") {
    const px = (p: Pt) => (xNumeric ? sx(toNum(p.xv)) : bx(xs.indexOf(p.xv)));
    // Groups step apart a little when they have error bars, so the bars don't sit on top of each other.
    const off = (gi: number) => (series.length > 1 && errOn ? (gi - (series.length - 1) / 2) * fs * 0.28 : 0);
    series.forEach((s, gi) => {
      const c = colorOf(s.g);
      out.push(`<path d="${s.pts.map((p, k) => `${k ? "L" : "M"}${f1(px(p) + off(gi))} ${f1(sy(valOf(p.s)))}`).join("")}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>`);
      for (const p of s.pts) {
        const e = errOf(p.s);
        if (e) out.push(whisker(px(p) + off(gi), sy(valOf(p.s) - e), sy(valOf(p.s) + e), c));
      }
    });
    series.forEach((s, gi) => {
      for (const p of s.pts) out.push(marker(px(p) + off(gi), sy(valOf(p.s)), s.g, tipOf(s.g, p.xv, p.s)));
    });
  } else if (t === "scatter") {
    for (const s of scatter)
      if (s.b != null && s.a != null) {
        const x1 = Math.min(...s.pts.map((p) => p.x));
        const x2 = Math.max(...s.pts.map((p) => p.x));
        const cl = (x: number) => Math.max(yt.lo, Math.min(yt.hi, s.a! + s.b! * x));
        out.push(`<line x1="${f1(sx(x1))}" y1="${f1(sy(cl(x1)))}" x2="${f1(sx(x2))}" y2="${f1(sy(cl(x2)))}" stroke="${colorOf(s.g)}" stroke-width="1.2" stroke-dasharray="${f1(fs * 0.5)} ${f1(fs * 0.3)}"/>`);
      }
    for (const s of scatter) for (const p of s.pts) out.push(marker(sx(p.x), sy(p.y), s.g, `${s.g ? `${s.g}\n` : ""}${o.x}: ${r3(p.x)}\n${o.y}: ${r3(p.y)}`));
    const one = scatter[0];
    if (scatter.length === 1 && one.r != null && !one.g) out.push(text(mL + fs * 0.6, mT + fs * 1.1, `r = ${one.r.toFixed(2).replace("-", "−")}, n = ${one.pts.length}`, { c: SUB }));
  } else if (t === "box") {
    const ng = series.length;
    const inner = band * 0.7;
    const bw = Math.max(2, (inner - (ng - 1) * 3) / ng);
    series.forEach((s, gi) =>
      s.pts.forEach((p) => {
        const k = xs.indexOf(p.xv);
        const x0 = mL + band * k + (band - inner) / 2 + gi * (bw + 3);
        const xm = x0 + bw / 2;
        const q = p.s;
        const iqr = q.q3 - q.q1;
        const lo = Math.min(...q.sorted.filter((v) => v >= q.q1 - 1.5 * iqr));
        const hi = Math.max(...q.sorted.filter((v) => v <= q.q3 + 1.5 * iqr));
        const c = ng > 1 ? colorOf(s.g) : PAL[0];
        out.push(`<path d="M${f1(xm)} ${f1(sy(lo))}V${f1(sy(q.q1))}M${f1(xm)} ${f1(sy(q.q3))}V${f1(sy(hi))}M${f1(xm - bw * 0.25)} ${f1(sy(lo))}H${f1(xm + bw * 0.25)}M${f1(xm - bw * 0.25)} ${f1(sy(hi))}H${f1(xm + bw * 0.25)}" stroke="${INK}" stroke-width="0.9" fill="none"/>`);
        out.push(`<rect x="${f1(x0)}" y="${f1(sy(q.q3))}" width="${f1(bw)}" height="${f1(Math.max(1, sy(q.q1) - sy(q.q3)))}" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="1.1" data-tip="${xml(`${s.g ? `${s.g}\n` : ""}${p.xv}\nMedian: ${r3(q.median)}\nMiddle half: ${r3(q.q1)} to ${r3(q.q3)}\nn = ${q.n}`)}"/>`);
        out.push(line(x0, sy(q.median), x0 + bw, sy(q.median), INK, 1.6));
        p.v.forEach((v, j) => {
          const far = v < lo || v > hi;
          if (!o.points && !far) return;
          const jx = xm + ((((j * 37) % 11) / 10) - 0.5) * bw * 0.55;
          out.push(`<circle cx="${f1(far ? xm : jx)}" cy="${f1(sy(v))}" r="${f1(mr * 0.62)}" fill="${far ? "none" : INK}" fill-opacity="${far ? 1 : 0.45}" stroke="${far ? INK : "none"}" stroke-width="0.9" data-tip="${xml(`${p.xv}: ${r3(v)}${far ? " (far from the rest)" : ""}`)}"/>`);
        });
      }),
    );
  } else if (hist) {
    hist.counts.forEach((c, k) => {
      const x0 = sx(hist!.edges[k]);
      const x1 = sx(hist!.edges[k + 1]);
      if (c) out.push(`<rect x="${f1(x0 + 0.5)}" y="${f1(sy(c))}" width="${f1(Math.max(0.5, x1 - x0 - 1))}" height="${f1(mT + ph - sy(c))}" fill="${PAL[0]}" data-tip="${xml(`${r3(hist!.edges[k])} to ${r3(hist!.edges[k + 1])}\n${c} ${c === 1 ? "value" : "values"}`)}"/>`);
    });
  }

  /* the key */
  const swatch = (i: number, x: number, y: number) => {
    const g = groups[i];
    const c = colorOf(g);
    if (t === "line") return line(x, y, x + fs * 1.5, y, c, 1.6) + marker(x + fs * 0.75, y, g, "");
    if (t === "scatter") return marker(x + fs * 0.6, y, g, "");
    return `<rect x="${f1(x)}" y="${f1(y - fs * 0.4)}" width="${f1(fs * 0.9)}" height="${f1(fs * 0.8)}" fill="${c}"${t === "box" ? ` fill-opacity="0.28" stroke="${c}"` : ""}/>`;
  };
  if (key === "right")
    names.forEach((n, i) => {
      const y = mT + fs * 0.6 + i * fs * 1.45;
      out.push(swatch(i, mL + pw + fs * 0.8, y));
      out.push(text(mL + pw + fs * 2.6, y + fs * 0.35, n));
    });
  if (key === "top")
    keyRows.forEach((row, ri) => {
      let x = mL;
      const y = (title ? fs * 2.1 : fs * 0.6) + ri * fs * 1.5 + fs * 0.2;
      for (const i of row) {
        out.push(swatch(i, x, y));
        out.push(text(x + fs * 1.9, y + fs * 0.35, names[i]));
        x += names[i].length * cw + fs * 2.6;
      }
    });
  if (errOn) out.push(text(W - fs * 0.4, H - fs * 0.45, `Error bars: ${errName}`, { anchor: "end", c: SUB, fs: fs * 0.85 }));

  const font = o.serif ? "'Times New Roman', Times, 'Liberation Serif', serif" : "Arial, Helvetica, 'Liberation Sans', sans-serif";
  const what = { bar: "Bar chart", line: "Line chart", scatter: "Scatter chart", box: "Box plot", hist: "Histogram" }[t];
  const label = `${what} of ${o.y}${t === "hist" ? "" : ` by ${o.x}`}${G ? `, coloured by ${o.group}` : ""}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${xml(font)}" role="img" aria-label="${xml(label)}"><title>${xml(title || label)}</title><rect width="${W}" height="${H}" fill="#fff"/>${out.join("")}</svg>`;
  return { ...base, svg };
}

/** Pixel size of the PNG at a given sharpness. */
export const pngSize = (mm: [number, number], dpi: number) => [Math.round((mm[0] / 25.4) * dpi), Math.round((mm[1] / 25.4) * dpi)] as const;
