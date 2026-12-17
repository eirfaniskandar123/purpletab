/**
 * Figures as pictures, in the browser: screenshots with their marks drawn on, flowcharts and charts
 * drawn at three times their size so they stay sharp in print. Results are kept while the page is
 * open, so the Pages view and downloads don't draw the same figure twice.
 */
import { flatten } from "@/lib/annot/paint";
import { type ChartOptions, drawChart } from "@/lib/data/chart";
import { parseCsv } from "@/lib/data/csv";
import { canvasMeasure as flowMeasure, drawFlow, parseFlow } from "@/lib/flow/flow";
import { svgToPng } from "@/lib/image/svg-png";
import type { FigurePng, Figures } from "./export";
import type { FigureSizes } from "./layout";
import { type Block, type Doc, isEmpty } from "./model";
import { getPic } from "./store";

type FigureBlock = Extract<Block, { t: "shot" | "flow" | "chart" }>;

const cache = new Map<string, Promise<FigurePng | null>>();
const keyOf = (b: FigureBlock, serif: boolean) =>
  b.t === "shot" ? `s|${b.pic}|${JSON.stringify({ ...b.marks, notes: undefined, burn: false })}` : b.t === "flow" ? `f|${b.flow.look}|${b.flow.font}|${b.flow.src}` : `c|${b.kind}|${serif}|${b.csv}`;

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

/** A chart from a table whose first column names the groups and whose other columns are the numbers. */
export function drawDocChart(csv: string, kind: "bar" | "line", serif: boolean) {
  const t = parseCsv(csv, { header: true });
  const [x, ...series] = t.headers;
  const rows: string[][] = [];
  for (const r of t.rows) for (let i = 0; i < series.length; i++) rows.push([r[0] ?? "", r[i + 1] ?? "", series[i]]);
  const one = series.length === 1;
  const o: ChartOptions = {
    type: kind,
    x: x ?? "",
    y: "Value",
    group: one ? "" : "Series",
    agg: "mean",
    err: "none",
    trend: false,
    points: kind === "line",
    bins: 10,
    title: "",
    xLabel: "",
    yLabel: one ? series[0] : " ",
    size: "two",
    grey: false,
    serif,
    pt: 9,
    key: one ? "none" : "top",
    grid: true,
  };
  if (!x || !series.length) return { svg: "", w: 0, h: 0, problem: "Add a first row of names: what goes across, then one name for each set of numbers." };
  return drawChart({ headers: [x, "Value", "Series"], rows }, o);
}

async function make(b: FigureBlock, serif: boolean): Promise<FigurePng | null> {
  if (b.t === "shot") {
    if (!b.pic || !b.marks) return null;
    const p = await getPic(b.pic);
    if (!p) return null;
    const img = await createImageBitmap(p.blob);
    try {
      return { bytes: await bytesOf(await flatten(img, { ...b.marks, burn: false })), w: img.width, h: img.height };
    } finally {
      img.close();
    }
  }
  if (b.t === "flow") {
    const m = parseFlow(b.flow.src);
    if (!m.nodes.size) return null;
    const d = drawFlow(m, { look: b.flow.look, font: b.flow.font }, flowMeasure());
    return { bytes: await bytesOf(await svgToPng(d.svg, d.w * 3, d.h * 3)), w: Math.round(d.w * 3), h: Math.round(d.h * 3) };
  }
  const c = drawDocChart(b.csv, b.kind, serif);
  if (!c.svg) return null;
  return { bytes: await bytesOf(await svgToPng(c.svg, c.w * 3, c.h * 3)), w: Math.round(c.w * 3), h: Math.round(c.h * 3) };
}

export function figure(b: FigureBlock, serif: boolean): Promise<FigurePng | null> {
  const k = keyOf(b, serif);
  let p = cache.get(k);
  if (!p) {
    p = make(b, serif).catch(() => null);
    cache.set(k, p);
    if (cache.size > 80) cache.delete(cache.keys().next().value!);
  }
  return p;
}

/** Every figure in a document, by block id. */
export async function docFigures(doc: Doc): Promise<{ figs: Figures; sizes: FigureSizes }> {
  const serif = doc.settings.font === "serif";
  const list = doc.pages.flatMap((p) => p.blocks).filter((b): b is FigureBlock => (b.t === "shot" || b.t === "flow" || b.t === "chart") && !isEmpty(b));
  const figs: Figures = new Map();
  const done = await Promise.all(list.map((b) => figure(b, serif)));
  list.forEach((b, i) => {
    const f = done[i];
    if (f) figs.set(b.id, f);
  });
  return { figs, sizes: new Map([...figs].map(([id, f]) => [id, { w: f.w, h: f.h }])) };
}

/** The PDF, made in the browser. */
export async function docPdf(doc: Doc, today: string) {
  const [{ makePdf }, { measurePicture, pictureText }, { figs, sizes }] = await Promise.all([import("./pdf"), import("@/lib/sheet/browser"), docFigures(doc)]);
  return makePdf(doc, {
    today,
    figs: sizes,
    pictures: async (ref) => {
      const f = figs.get(ref);
      return f ? { bytes: f.bytes } : null;
    },
    pictureText,
    pictureMeasure: measurePicture,
  });
}

export const todayText = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
