"use client";

import { Check, Copy, Download, FileUp } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Card, Field, Note, Toggle } from "@/components/tool/creator/parts";
import { Counter } from "@/components/tool/text/Counter";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { type Agg, type ChartOptions, type ChartSize, type ChartType, columns, drawChart, type ErrorBars, type KeyPlace, niceLabel, pickColumns, pngSize, SIZES } from "@/lib/data/chart";
import { baseName, decodeText, parseCsv } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { useHandoffText } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";

/** A made-up plant trial: three treatments, four plots each, measured for six weeks. */
const SAMPLE = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = () => [0, 1, 2, 3, 4, 5].reduce((a) => a + rnd(), 0) - 3;
  const rows = ["Plot,Treatment,Week,Height_cm,Leaves"];
  let p = 1;
  for (const [t, g] of [["Control", 1.5], ["Low nitrogen", 2.0], ["High nitrogen", 2.6]] as const)
    for (let k = 0; k < 4; k++, p++)
      for (let w = 1; w <= 6; w++) {
        const h = 2 + g * w + noise() * (0.4 + w * 0.12);
        rows.push(`P${String(p).padStart(2, "0")},${t},${w},${h.toFixed(1)},${Math.max(2, Math.round(h * 0.55 + 2 + noise() * 1.2))}`);
      }
  return rows.join("\n");
})();

const TYPES: { value: ChartType; label: string }[] = [
  { value: "bar", label: "Bar" },
  { value: "line", label: "Line" },
  { value: "scatter", label: "Scatter" },
  { value: "box", label: "Box" },
  { value: "hist", label: "Histogram" },
];
const MAX = 50 * 1024 * 1024;

/** Draws the SVG on a canvas at the chosen sharpness and gives back a PNG. */
/** Draws the SVG at an exact pixel size, the one the size line shows. */
async function toPng(svg: string, pw: number, ph: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("PNG failed"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Writes the sharpness into the PNG (a pHYs chunk), so Word and journals see 300 or 600 dpi, not 96. */
async function withDpi(png: Blob, dpi: number): Promise<Blob> {
  const buf = new Uint8Array(await png.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4);
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1;
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  // After the 8-byte signature and the 25-byte IHDR chunk.
  return new Blob([buf.subarray(0, 33), chunk, buf.subarray(33)], { type: "image/png" });
}
let CRC: Uint32Array | null = null;
function crc32(b: Uint8Array): number {
  if (!CRC) {
    CRC = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function ChartsFromCsv() {
  const [text, setText] = useState(SAMPLE);
  const [name, setName] = useState("chart");
  const [o, setO] = useState<ChartOptions>({
    type: "line",
    x: "Week",
    y: "Height_cm",
    group: "Treatment",
    agg: "mean",
    err: "se",
    trend: true,
    points: true,
    bins: 10,
    title: "",
    xLabel: "Week",
    yLabel: "Height (cm)",
    size: "one",
    grey: false,
    serif: false,
    pt: 8,
    key: "top",
    grid: false,
  });
  const [dirty, setDirty] = useState({ x: false, y: false });
  const [dpi, setDpi] = useState(300);
  const [state, setState] = useState<{ kind: "" | "ok" | "fail"; text: string }>({ kind: "", text: "" });
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const table = useMemo(() => parseCsv(text), [text]);
  const cols = useMemo(() => columns(table), [table]);
  const chart = useMemo(() => drawChart(table, o), [table, o]);
  const set = (p: Partial<ChartOptions>) => setO((cur) => ({ ...cur, ...p }));

  /** A new chart type: keep the columns that still fit, pick others, and label them unless the labels were typed. */
  const repick = (type: ChartType) => {
    const p = pickColumns(cols, type);
    const c = (n: string) => cols.find((x) => x.name === n);
    const y = c(o.y)?.numeric ? o.y : p.y;
    const xOk = c(o.x) && (type !== "scatter" || (c(o.x)!.numeric && o.x !== y));
    const x = type === "hist" ? "" : xOk ? o.x : p.x;
    const group = type === "hist" ? "" : c(o.group) || o.group === "" ? o.group : p.group;
    set({ type, x, y, group, ...(dirty.x ? {} : { xLabel: niceLabel(type === "hist" ? y : x) }), ...(dirty.y ? {} : { yLabel: type === "hist" ? "Count" : niceLabel(y) }) });
  };
  /** New data. When its columns change, pick columns again. */
  const load = (t: string, file?: string) => {
    const before = table.headers.join("\u0000");
    setText(t);
    const parsed = parseCsv(t);
    if (file) setName(baseName(file));
    if (!file && parsed.headers.join("\u0000") === before) return;
    setDirty({ x: false, y: false });
    const p = pickColumns(columns(parsed), o.type);
    set({ ...p, xLabel: niceLabel(o.type === "hist" ? p.y : p.x), yLabel: o.type === "hist" ? "Count" : niceLabel(p.y), title: "" });
  };
  useHandoffText((t) => load(t, "chart.csv"));
  const open = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX) return setState({ kind: "fail", text: "That file is over 50 MB. Charts need far fewer rows; try a summary of the data." });
    load(decodeText(await f.arrayBuffer()).text, f.name);
    setState({ kind: "", text: "" });
  };

  const colItems = (filter: (c: (typeof cols)[number]) => boolean) => cols.filter(filter).map((c) => ({ value: c.name, label: c.name, meta: c.numeric ? "Numbers" : `${c.distinct} different values` }));
  const numItems = colItems((c) => c.numeric);
  const groupItems = [{ value: "", label: "None" }, ...colItems((c) => c.name !== o.x && c.name !== o.y && c.distinct <= 12)];
  const xItems = colItems((c) => (o.type === "scatter" ? c.numeric : true));
  const [pw, ph] = pngSize(chart.mm, dpi);
  const done = (text: string) => setState({ kind: "ok", text });

  const savePng = async () => {
    try {
      downloadBlob(await withDpi(await toPng(chart.svg, pw, ph), dpi), `${name}.png`);
      done(`Saved ${name}.png, ${pw} × ${ph} pixels at ${dpi} dpi.`);
    } catch {
      setState({ kind: "fail", text: "Your browser couldn't make the picture. Save the SVG instead." });
    }
  };
  const copyPng = async () => {
    try {
      const blob = toPng(chart.svg, pw, ph);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      done("Picture copied. Paste it into Word, Google Docs or your slides.");
    } catch {
      setState({ kind: "fail", text: "Your browser blocked copying pictures. Download the PNG instead." });
    }
  };

  const tipAt = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest("[data-tip]");
    const t = el?.getAttribute("data-tip");
    setTip(t ? { x: e.clientX, y: e.clientY, text: t } : null);
  };

  return (
    <div className="grid gap-4">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <Card label="Your chart">
          <figure aria-label="Preview" className="relative flex justify-center overflow-hidden rounded-xl border border-border bg-white p-3 sm:p-4" onPointerMove={tipAt} onPointerLeave={() => setTip(null)}>
            {chart.problem ? (
              <p className="px-4 py-16 text-center text-sm text-[#555]">{chart.problem}</p>
            ) : (
              <div className="w-full [&>svg]:mx-auto [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" style={{ maxWidth: Math.round(chart.w * (o.size === "one" ? 1.9 : 1.15)) }} dangerouslySetInnerHTML={{ __html: chart.svg }} />
            )}
          </figure>
          {tip && (
            <div role="tooltip" className="pointer-events-none fixed z-50 max-w-60 rounded-lg bg-foreground px-2.5 py-1.5 text-[13px] leading-snug whitespace-pre-line text-background shadow-lg" style={{ left: Math.min(tip.x + 14, (typeof window === "undefined" ? 9999 : window.innerWidth) - 250), top: tip.y + 16 }}>
              {tip.text}
            </div>
          )}
          <p className="text-[13px] text-muted-foreground">
            {chart.mm[0]} × {Math.round(chart.mm[1])} mm · {pw} × {ph} pixels at {dpi} dpi · {SIZES[o.size].note}
            {chart.skipped > 0 && ` · ${chart.skipped} ${chart.skipped === 1 ? "row was" : "rows were"} left out for a missing number`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="lg" disabled={!chart.svg} onClick={savePng}>
              <Download aria-hidden="true" /> Download PNG
            </Button>
            <Segmented
              label="Sharpness"
              className="w-fit [&>button]:px-3 [&>button]:whitespace-nowrap"
              value={String(dpi)}
              options={[
                { value: "300", label: "300 dpi" },
                { value: "600", label: "600 dpi" },
              ]}
              onChange={(v) => setDpi(Number(v))}
            />
            <Button variant="outline" size="lg" disabled={!chart.svg} onClick={() => (downloadBlob(new Blob([chart.svg], { type: "image/svg+xml;charset=utf-8" }), `${name}.svg`), done(`Saved ${name}.svg. It stays sharp at any size.`))}>
              <Download aria-hidden="true" /> Download SVG
            </Button>
            <Button variant="outline" size="lg" disabled={!chart.svg} onClick={copyPng}>
              {state.kind === "ok" && state.text.startsWith("Picture") ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copy picture
            </Button>
          </div>
          {state.text && (
            <p role="status" className={cn("text-sm", state.kind === "fail" ? "text-destructive" : "text-muted-foreground")}>
              {state.text}
            </p>
          )}
        </Card>

        <Card label="Chart settings">
          <h2 className="text-base font-semibold">Chart</h2>
          <Segmented<ChartType> label="Chart type" className="[&>button]:whitespace-nowrap" value={o.type} options={TYPES} onChange={(t) => repick(t)} />
          <div className="grid gap-3 sm:grid-cols-2">
            {o.type !== "hist" && (
              <Field label="Across">
                <SelectMenu label="Across" value={o.x} items={xItems} placeholder="Pick a column" onChange={(v) => set({ x: v, ...(dirty.x ? {} : { xLabel: niceLabel(v) }) })} />
              </Field>
            )}
            <Field label={o.type === "hist" ? "Values" : "Up"}>
              <SelectMenu label={o.type === "hist" ? "Values" : "Up"} value={o.y} items={numItems} placeholder="Pick a column of numbers" onChange={(v) => set({ y: v, ...(o.type === "hist" ? (dirty.x ? {} : { xLabel: niceLabel(v) }) : dirty.y ? {} : { yLabel: niceLabel(v) }) })} />
            </Field>
            {o.type !== "hist" && (
              <Field label="Colour by">
                <SelectMenu label="Colour by" value={o.group} items={groupItems} onChange={(v) => set({ group: v })} />
              </Field>
            )}
          </div>
          {(o.type === "bar" || o.type === "line") && (
            <>
              <Field label="Repeated values" hint="When a value across has several rows, the chart shows one number for them.">
                <Segmented<Agg>
                  label="Repeated values"
                  className="[&>button]:whitespace-nowrap"
                  value={o.agg}
                  options={[
                    { value: "mean", label: "Mean" },
                    { value: "median", label: "Median" },
                    { value: "sum", label: "Sum" },
                    { value: "count", label: "Count" },
                  ]}
                  onChange={(agg) => set({ agg })}
                />
              </Field>
              {o.agg === "mean" && (
                <Field label="Error bars">
                  <Segmented<ErrorBars>
                    label="Error bars"
                    className="[&>button]:whitespace-nowrap"
                    value={o.err}
                    options={[
                      { value: "none", label: "None" },
                      { value: "sd", label: "SD" },
                      { value: "se", label: "SE" },
                      { value: "ci", label: "95% CI" },
                    ]}
                    onChange={(err) => set({ err })}
                  />
                </Field>
              )}
            </>
          )}
          {o.type === "scatter" && <Toggle id="ch-trend" label="Trend line and r" hint="A straight line of best fit, and the correlation r, for each colour." checked={o.trend} onChange={(trend) => set({ trend })} />}
          {o.type === "box" && <Toggle id="ch-pts" label="Show each value" hint="Values far from the rest are always shown, as open circles." checked={o.points} onChange={(points) => set({ points })} />}
          {o.type === "hist" && (
            <Field id="ch-bins" label="Bars" note="about">
              <Counter id="ch-bins" label="Bars" value={o.bins} min={3} max={40} onChange={(bins) => set({ bins })} />
            </Field>
          )}

          <h2 className="mt-1 text-base font-semibold">Labels</h2>
          <Field id="ch-title" label="Title" note="leave it empty for a paper; the caption goes in your document">
            <Input id="ch-title" value={o.title} onChange={(e) => set({ title: e.target.value })} autoComplete="off" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="ch-xl" label={o.type === "hist" ? "Label along the bottom" : "Across label"}>
              <Input id="ch-xl" value={o.xLabel} onChange={(e) => (setDirty((d) => ({ ...d, x: true })), set({ xLabel: e.target.value }))} autoComplete="off" />
            </Field>
            <Field id="ch-yl" label="Up label">
              <Input id="ch-yl" value={o.yLabel} onChange={(e) => (setDirty((d) => ({ ...d, y: true })), set({ yLabel: e.target.value }))} autoComplete="off" />
            </Field>
          </div>

          <h2 className="mt-1 text-base font-semibold">Look</h2>
          <Field label="Size">
            <Segmented<ChartSize>
              label="Size"
              className="[&>button]:whitespace-nowrap"
              value={o.size}
              options={[
                { value: "one", label: "One column" },
                { value: "two", label: "Two columns" },
                { value: "slide", label: "Slide" },
              ]}
              onChange={(size) => set({ size, pt: SIZES[size].pt, key: size === "one" ? "top" : "right" })}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Colours">
              <Segmented
                label="Colours"
                className="[&>button]:whitespace-nowrap"
                value={o.grey ? "grey" : "colour"}
                options={[
                  { value: "colour", label: "Colour" },
                  { value: "grey", label: "Greys" },
                ]}
                onChange={(v) => set({ grey: v === "grey" })}
              />
            </Field>
            <Field label="Letters">
              <Segmented
                label="Letters"
                className="[&>button]:whitespace-nowrap"
                value={o.serif ? "serif" : "sans"}
                options={[
                  { value: "sans", label: "Sans" },
                  { value: "serif", label: "Serif" },
                ]}
                onChange={(v) => set({ serif: v === "serif" })}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <Field id="ch-pt" label="Text size" note="points">
              <Counter id="ch-pt" label="Text size" value={o.pt} min={6} max={28} onChange={(pt) => set({ pt })} />
            </Field>
            <Field label="Key">
              <Segmented<KeyPlace>
                label="Key"
                className="[&>button]:whitespace-nowrap"
                value={o.key}
                options={[
                  { value: "right", label: "Beside" },
                  { value: "top", label: "Above" },
                  { value: "none", label: "None" },
                ]}
                onChange={(key) => set({ key })}
              />
            </Field>
          </div>
          <Toggle id="ch-grid" label="Grid lines" checked={o.grid} onChange={(grid) => set({ grid })} />
        </Card>
      </div>

      <Card label="Your data">
        <Field
          id="ch-in"
          label="Your data"
          note={table.headers.length ? `${table.rows.length} rows · ${table.headers.length} columns` : undefined}
          aside={
            <>
              <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" tabIndex={-1} onChange={(e) => (void open(e.target.files?.[0]), (e.target.value = ""))} />
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => fileRef.current?.click()}>
                <FileUp aria-hidden="true" /> Open a file
              </Button>
            </>
          }
          hint="CSV, or cells pasted from Excel or Google Sheets, with the column names in the first row. The sample is a made-up plant trial."
        >
          <Textarea id="ch-in" value={text} spellCheck={false} onChange={(e) => load(e.target.value)} className="max-h-80 min-h-40 font-mono text-[13px]" />
        </Field>
        {o.type === "scatter" && !o.group && cols.length > 0 && <Note>Tip: pick a column in Colour by to see each group in its own colour and shape, with its own trend line.</Note>}
      </Card>
    </div>
  );
}
