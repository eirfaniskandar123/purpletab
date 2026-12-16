"use client";

import { Download, LoaderCircle, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob, zipFiles } from "@/lib/image/process";
import { openForRender, renderPage } from "@/lib/pdf/render";
import { canDecode, measurePicture, pictureText, toPng } from "@/lib/sheet/browser";
import { isSheetFile, MAX_SHEET_BYTES, measureRows, planBook, readBook } from "@/lib/sheet/convert";
import { type DrawOptions, makePdf } from "@/lib/sheet/draw";
import { FACE_BYTES, facesNeeded, splitRuns } from "@/lib/sheet/fonts";
import { describeSetup, type PagePlan, type PrintOptions, type ScaleMode, TooManyPages } from "@/lib/sheet/layout";
import type { Font, Sheet, Workbook } from "@/lib/sheet/types";
import { SheetError } from "@/lib/sheet/xlsx";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { Counter } from "../text/Counter";
import { Note, Toggle } from "../creator/parts";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, Progress } from "./parts";

const ACCEPT = [".xlsx", ".xlsm", ".ods", ".csv", ".tsv"];
/** Pages drawn in the preview. The download has them all. */
const PREVIEW_PAGES = 12;

const SCALES: { value: ScaleMode; label: string; hint: string }[] = [
  { value: "file", label: "As set in the file", hint: "Each sheet uses its own setting" },
  { value: "actual", label: "Actual size", hint: "Prints at 100%" },
  { value: "fitSheet", label: "Fit sheet on one page", hint: "Shrinks it to one page" },
  { value: "fitCols", label: "Fit all columns on one page", hint: "Keeps the table whole across, any number of pages down" },
  { value: "fitRows", label: "Fit all rows on one page", hint: "Keeps it to one page down" },
  { value: "custom", label: "Custom size", hint: "Pick a %" },
];

const PAPERS: { name: string; size: [number, number] }[] = [
  { name: "A4", size: [595.28, 841.89] },
  { name: "Letter", size: [612, 792] },
  { name: "Legal", size: [612, 1008] },
  { name: "A3", size: [841.89, 1190.55] },
  { name: "A5", size: [419.53, 595.28] },
];

function paperName([w, h]: [number, number]) {
  const lo = Math.min(w, h);
  const hi = Math.max(w, h);
  const p = PAPERS.find((x) => Math.abs(x.size[0] - lo) < 3 && Math.abs(x.size[1] - hi) < 3);
  return p ? p.name : `${Math.round((lo / 72) * 25.4)} × ${Math.round((hi / 72) * 25.4)} mm`;
}

const DEFAULTS: PrintOptions = { scale: "file", custom: 100, paper: "file", orientation: "file", margins: "file", useAreas: true, titles: true, gridlines: null, headings: null, centre: null, order: null };

const baseName = (n: string) => n.replace(/\.[^.]+$/, "") || "spreadsheet";
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fileFont = (book: Workbook, s: number): Font => book.styles[s]?.font ?? book.styles[0].font;

interface Loaded {
  file: File;
  book: Workbook;
  rowHs: Map<Sheet, (r: number) => number>;
}

function useSheetFile() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const add = useCallback((files: File[]) => {
    const bad: string[] = [];
    const ok = files.filter((f) => {
      if (/\.xls$/i.test(f.name)) bad.push(`${f.name}: it’s an older .xls file. Open it in Excel and save it as .xlsx first`);
      else if (!isSheetFile(f.name)) bad.push(`${f.name}: this tool takes .xlsx, .ods and .csv files`);
      else if (f.size > MAX_SHEET_BYTES) bad.push(`${f.name}: bigger than 50 MB`);
      else return true;
      return false;
    });
    if (ok.length > 1) bad.push(`One spreadsheet at a time, so ${ok.length - 1} ${ok.length === 2 ? "was" : "were"} skipped`);
    setSkipped(bad);
    const f = ok[0];
    if (!f) return;
    (async () => {
      try {
        setLoading("Reading the spreadsheet…");
        const book = await readBook(f.name, new Uint8Array(await f.arrayBuffer()), navigator.language);
        const sheets = book.sheets.filter((s) => !s.hidden);
        if (!sheets.length) throw new SheetError("every sheet in it is hidden");
        const texts = function* (): Generator<[string, Font]> {
          for (const s of sheets) for (const row of s.rows.values()) for (const c of row.values()) if (c.text) yield [c.text, fileFont(book, c.s)];
        };
        const faces = facesNeeded(texts());
        const bytes = [...faces].reduce((a, f) => a + FACE_BYTES[f], 0);
        setLoading(bytes > 2_000_000 ? `Getting the fonts this file uses (${formatBytes(bytes)}, only this once)…` : "Getting the fonts this file uses…");
        const rowHs = await measureRows(book, sheets, { measurePicture });
        setLoaded({ file: f, book, rowHs });
      } catch (e) {
        setSkipped((s) => [...s, `${f.name}: ${e instanceof SheetError ? e.message : e instanceof TypeError ? "couldn’t download a font it needs. Check your connection and try again" : "couldn’t read this file"}`]);
      } finally {
        setLoading("");
      }
    })();
  }, []);
  useHandoff(add);
  const reset = useCallback(() => {
    setLoaded(null);
    setSkipped([]);
  }, []);
  return { loaded, loading, skipped, add, reset };
}

export function ExcelToPdf() {
  const { loaded, loading, skipped, add, reset: clear } = useSheetFile();
  const [what, setWhat] = useState<"all" | "pick">("all");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [o, setO] = useState<PrintOptions>(DEFAULTS);
  const [pageNumbers, setPageNumbers] = useState(true);
  const [sheetName, setSheetName] = useState(false);
  const [out, setOut] = useState<"one" | "each">("one");
  const [zoom, setZoom] = useState<"s" | "l">("s");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; pages: number } | null>(null);
  const [error, setError] = useState("");

  const set = <K extends keyof PrintOptions>(k: K, v: PrintOptions[K]) => setO((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!loaded) return;
    setChosen(new Set(loaded.book.sheets.filter((s) => !s.hidden).map((s) => s.name)));
    setWhat("all");
    setO(DEFAULTS);
    setResult(null);
    setError("");
  }, [loaded]);

  const visible = useMemo(() => loaded?.book.sheets.filter((s) => !s.hidden) ?? [], [loaded]);
  const sheets = useMemo(() => (what === "all" ? visible : visible.filter((s) => chosen.has(s.name))), [what, visible, chosen]);

  const plan = useMemo((): { pages: PagePlan[]; problem: string } => {
    if (!loaded || !sheets.length) return { pages: [], problem: "" };
    try {
      return { pages: planBook(sheets, o, loaded.rowHs), problem: "" };
    } catch (e) {
      if (e instanceof TooManyPages) return { pages: [], problem: `${e.message}. Pick a smaller print area, fewer sheets or a fit option.` };
      throw e;
    }
  }, [loaded, sheets, o]);

  const drawOptions = useCallback(
    (fileName: string): DrawOptions => ({ fileName, pageNumbers, sheetName, locale: navigator.language, pictureText, measurePicture, toPng, canDecode }),
    [pageNumbers, sheetName],
  );

  // What the sheets ask for, shown when a switch follows each sheet.
  const fromFile = (k: "gridlines" | "headings" | "hCenter") => sheets.length > 0 && sheets.every((s) => s.setup[k]);
  const mixed = (k: "gridlines" | "headings" | "hCenter") => new Set(sheets.map((s) => s.setup[k])).size > 1;

  const notes = useMemo(() => {
    if (!loaded) return { charts: [] as string[], pictureText: false };
    const charts = sheets.filter((s) => s.skipped.charts + s.skipped.other > 0).map((s) => `${s.name} (${[s.skipped.charts && plural(s.skipped.charts, "chart"), s.skipped.other && plural(s.skipped.other, "shape")].filter(Boolean).join(", ")})`);
    let pic = false;
    outer: for (const s of sheets)
      for (const row of s.rows.values())
        for (const c of row.values())
          if (c.text && splitRuns(c.text, fileFont(loaded.book, c.s)).some((r) => r.slot.kind === "picture")) {
            pic = true;
            break outer;
          }
    return { charts, pictureText: pic };
  }, [loaded, sheets]);

  const download = async () => {
    if (!loaded || !plan.pages.length) return;
    setError("");
    const name = baseName(loaded.file.name);
    try {
      if (out === "one" || sheets.length === 1) {
        setBusy({ done: 0, total: plan.pages.length });
        const bytes = await makePdf(loaded.book, plan.pages, { ...drawOptions(loaded.file.name), onPage: (done, total) => setBusy({ done, total }) }, loaded.rowHs);
        const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
        const file = `${sheets.length === 1 && visible.length > 1 ? `${name} - ${sheets[0].name}` : name}.pdf`;
        downloadBlob(blob, file);
        setResult({ blob, name: file, pages: plan.pages.length });
      } else {
        const files: { name: string; blob: Blob }[] = [];
        let done = 0;
        setBusy({ done, total: plan.pages.length });
        for (const s of sheets) {
          const pages = plan.pages.filter((p) => p.sheet === s);
          if (!pages.length) continue;
          const bytes = await makePdf(loaded.book, pages, { ...drawOptions(loaded.file.name), onPage: (n) => setBusy({ done: done + n, total: plan.pages.length }) }, loaded.rowHs);
          done += pages.length;
          files.push({ name: `${name} - ${s.name.replace(/[\\/:*?"<>|]/g, "_")}.pdf`, blob: new Blob([bytes as BlobPart], { type: "application/pdf" }) });
        }
        const blob = await zipFiles(files);
        downloadBlob(blob, `${name}.zip`);
        setResult({ blob, name: `${name}.zip`, pages: plan.pages.length });
      }
    } catch (e) {
      setError(e instanceof TypeError ? "Couldn’t download a font the file needs. Check your connection and try again." : "Couldn’t make the PDF. Try other settings, or save the file again in Excel.");
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    clear();
    setResult(null);
    setError("");
  };

  if (loaded && result) {
    return (
      <Done title="Done. Your PDF is ready." line={`${result.name} · ${plural(result.pages, "page")} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download again
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Change settings
        </Button>
        <Button size="lg" variant="ghost" onClick={reset}>
          <RotateCcw /> Start over
        </Button>
      </Done>
    );
  }

  const scaleBits = sheets
    .map((s) => {
      const p = plan.pages.find((x) => x.sheet === s);
      return p ? `${s.name} ${Math.round(p.scale * 100)}%` : "";
    })
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!loaded ? (
        loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card p-10 text-sm text-muted-foreground" role="status">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> {loading}
          </div>
        ) : (
          <Dropzone accept={ACCEPT} onFiles={add} multiple={false} title="Drop a spreadsheet to turn into a PDF" noun={["a spreadsheet", "spreadsheets"]} />
        )
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <aside aria-label="Print settings" className="motion-enter flex min-w-0 flex-[1_1_340px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-11 shrink-0 place-items-center rounded-md bg-foreground font-mono text-[10px] font-bold text-background">{loaded.file.name.split(".").pop()!.toUpperCase().slice(0, 4)}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold" title={loaded.file.name}>
                    {loaded.file.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {plural(visible.length, "sheet")} · {formatBytes(loaded.file.size)}
                    {loaded.book.sheets.length > visible.length && ` · ${plural(loaded.book.sheets.length - visible.length, "hidden sheet")} left out`}
                  </span>
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={reset}>
                Open another
              </Button>
            </div>

            {visible.length > 1 && (
              <Section title="Print">
                <Segmented
                  label="Print"
                  value={what}
                  options={[
                    { value: "all", label: "Whole workbook" },
                    { value: "pick", label: "Chosen sheets" },
                  ]}
                  onChange={setWhat}
                />
                {what === "pick" && (
                  <div role="group" aria-label="Sheets" className="flex flex-wrap gap-1.5">
                    {visible.map((s) => {
                      const on = chosen.has(s.name);
                      return (
                        <button
                          key={s.name}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setChosen((c) => {
                              const n = new Set(c);
                              if (on) n.delete(s.name);
                              else n.add(s.name);
                              return n;
                            })
                          }
                          className={cn(
                            "rounded-full border px-3 py-1 text-[13px] transition-colors",
                            on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                          )}
                        >
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </Section>
            )}

            <Section title="Scaling">
              <ScaleCards value={o.scale} onChange={(v) => set("scale", v)} />
              {o.scale === "custom" && (
                <div className="flex items-center gap-3">
                  <Counter id="xl-pct" label="Size" value={o.custom} onChange={(v) => set("custom", v)} min={10} max={400} />
                  <label htmlFor="xl-pct" className="text-sm text-muted-foreground">
                    % of normal size
                  </label>
                </div>
              )}
            </Section>

            <Section title="Paper">
              <div role="group" aria-label="Paper" className="flex flex-wrap gap-1.5">
                {[{ name: "As set in the file", size: null }, ...PAPERS].map((p) => {
                  const on = p.size ? o.paper !== "file" && paperName(o.paper) === p.name : o.paper === "file";
                  return (
                    <button
                      key={p.name}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set("paper", p.size ?? "file")}
                      className={cn(
                        "rounded-full border px-3 py-1 text-[13px] transition-colors",
                        on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                      )}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-1.5">
                <h4 className="text-xs font-medium text-muted-foreground">Orientation</h4>
                <Segmented
                  label="Orientation"
                  className="w-auto whitespace-nowrap"
                  value={o.orientation}
                  options={[
                    { value: "file", label: "As in the file" },
                    { value: "portrait", label: "Portrait" },
                    { value: "landscape", label: "Landscape" },
                  ]}
                  onChange={(v) => set("orientation", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <h4 className="text-xs font-medium text-muted-foreground">Margins</h4>
                <Segmented
                  label="Margins"
                  className="w-auto whitespace-nowrap"
                  value={o.margins}
                  options={[
                    { value: "file", label: "As in the file" },
                    { value: "normal", label: "Normal" },
                    { value: "narrow", label: "Narrow" },
                    { value: "wide", label: "Wide" },
                  ]}
                  onChange={(v) => set("margins", v)}
                />
              </div>
            </Section>

            <Section title="On the page">
              <div className="flex flex-col gap-3">
                <Toggle id="xl-area" label="Use each sheet’s print area" hint="Leaves out cells outside the area set in Excel." checked={o.useAreas} onChange={(v) => set("useAreas", v)} />
                <Toggle id="xl-titles" label="Repeat the title rows on every page" hint="Excel’s “Print titles”." checked={o.titles} onChange={(v) => set("titles", v)} />
                <Toggle id="xl-grid" label="Gridlines" hint={o.gridlines === null && mixed("gridlines") ? "As set in each sheet." : undefined} checked={o.gridlines ?? fromFile("gridlines")} onChange={(v) => set("gridlines", v)} />
                <Toggle
                  id="xl-heads"
                  label="Row and column headings"
                  hint={o.headings === null && mixed("headings") ? "As set in each sheet." : "The A, B, C and 1, 2, 3 around the cells."}
                  checked={o.headings ?? fromFile("headings")}
                  onChange={(v) => set("headings", v)}
                />
                <Toggle id="xl-num" label="Page numbers at the bottom" hint="Unless the file’s own footer already has them." checked={pageNumbers} onChange={setPageNumbers} />
                <Toggle id="xl-name" label="Sheet name at the top" checked={sheetName} onChange={setSheetName} />
                <Toggle id="xl-centre" label="Centre across the page" hint={o.centre === null && mixed("hCenter") ? "As set in each sheet." : undefined} checked={o.centre ?? fromFile("hCenter")} onChange={(v) => set("centre", v)} />
              </div>
            </Section>

            <Section title="Page order" hint="When a sheet is wider and longer than a page.">
              <Segmented
                label="Page order"
                className="w-auto whitespace-nowrap"
                value={o.order ?? sheets[0]?.setup.order ?? "down"}
                options={[
                  { value: "down", label: "Down, then over" },
                  { value: "over", label: "Over, then down" },
                ]}
                onChange={(v) => set("order", v)}
              />
            </Section>

            <Section title="Save as">
              {sheets.length > 1 && (
                <Segmented
                  label="Save as"
                  value={out}
                  options={[
                    { value: "one", label: "One PDF" },
                    { value: "each", label: "A PDF per sheet" },
                  ]}
                  onChange={setOut}
                />
              )}
              {busy ? (
                <Progress label="Making the PDF…" done={busy.done} total={busy.total} />
              ) : (
                <Button size="lg" className="self-start" disabled={!plan.pages.length} onClick={download}>
                  <Download /> {out === "each" && sheets.length > 1 ? "Download ZIP" : "Download PDF"}
                </Button>
              )}
            </Section>
            <div className="border-t border-border p-5">
              <LocalNote />
            </div>
          </aside>

          <section aria-label="Preview" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold">Preview</h2>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {plan.pages.length ? (
                    <>
                      <b className="text-foreground">{plural(plan.pages.length, "page")}</b> · {[...new Set(plan.pages.map((p) => paperName(p.paper)))].join(", ")} · {scaleBits.join(", ")}
                    </>
                  ) : sheets.length ? (
                    "Nothing to print on these sheets."
                  ) : (
                    "Pick at least one sheet."
                  )}
                </p>
              </div>
              <Segmented
                label="Preview size"
                className="w-auto"
                value={zoom}
                options={[
                  { value: "s", label: "Small" },
                  { value: "l", label: "Large" },
                ]}
                onChange={setZoom}
              />
            </div>

            {sheets.length > 0 && (
              <div className="rounded-xl bg-surface px-4 py-3 text-[13.5px] leading-relaxed">
                <p className="font-semibold">Set in the file</p>
                <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-muted-foreground">
                  {sheets.map((s) => (
                    <li key={s.name}>
                      <b className="text-foreground">{s.name}:</b> {describeSetup(s) || "nothing set, so the defaults are used"}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {plan.problem && <Note tone="warn">{plan.problem}</Note>}
            {plan.pages.length > 0 && <PreviewPages book={loaded.book} pages={plan.pages} options={drawOptions(loaded.file.name)} rowHs={loaded.rowHs} large={zoom === "l"} />}

            {notes.charts.length > 0 && <Note tone="warn">Charts and shapes aren’t included yet, so they’re left out: {notes.charts.join(", ")}. Pictures like logos are kept.</Note>}
            {notes.pictureText && <Note>Some text, like Arabic, Hebrew, Thai or an emoji, is drawn as a sharp picture so it looks right. It can’t be copied from the PDF.</Note>}
            <Note>
              Kept from the file: column widths, row heights, fonts, fill colours, borders, alignment, number formats (money, dates, %), merged cells, hidden rows and columns, pictures, print areas, title rows, headers and footers, and the
              page breaks you set. Old .xls files: save them as .xlsx in Excel first.
            </Note>
          </section>
        </div>
      )}
    </div>
  );
}

/** Excel's scaling choices as cards you pick one of. */
function ScaleCards({ value, onChange }: { value: ScaleMode; onChange: (v: ScaleMode) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (i: number) => {
    const n = (i + SCALES.length) % SCALES.length;
    onChange(SCALES[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Scaling" className="flex flex-col gap-1.5">
      {SCALES.map((s, i) => {
        const on = s.value === value;
        return (
          <button
            key={s.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(s.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                e.preventDefault();
                move(i + 1);
              } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                e.preventDefault();
                move(i - 1);
              }
            }}
            className={cn(
              "flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
              on ? "border-foreground bg-surface" : "border-border hover:border-muted-foreground",
            )}
          >
            <span aria-hidden="true" className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-foreground" : "border-muted-foreground")}>
              {on && <span className="size-2 rounded-full bg-foreground" />}
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium">{s.label}</span>
              <span className="text-xs text-muted-foreground">{s.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The first pages of the real PDF, redrawn a moment after the settings change. */
function PreviewPages({ book, pages, options, rowHs, large }: { book: Workbook; pages: PagePlan[]; options: DrawOptions; rowHs: Map<Sheet, (r: number) => number>; large: boolean }) {
  const [shots, setShots] = useState<{ url: string; w: number; h: number }[]>([]);
  const [drawing, setDrawing] = useState(true);
  const [problem, setProblem] = useState("");
  const latest = useRef({ book, pages, options, rowHs });
  latest.current = { book, pages, options, rowHs };
  const key = `${pages.length}|${pages.map((p) => `${p.sheet.name}:${p.rows[0]}-${p.rows.length}:${p.cols[0]}-${p.cols.length}:${p.scale}:${p.paper}:${p.x}:${p.y}:${p.gridlines}:${p.headings}`).slice(0, PREVIEW_PAGES).join(",")}|${options.pageNumbers}|${options.sheetName}`;

  useEffect(() => {
    let live = true;
    setDrawing(true);
    const t = setTimeout(async () => {
      try {
        const c = latest.current;
        const bytes = await makePdf(c.book, c.pages, { ...c.options, limit: PREVIEW_PAGES }, c.rowHs);
        const doc = await openForRender(new File([bytes as BlobPart], "preview.pdf", { type: "application/pdf" }));
        const out: { url: string; w: number; h: number }[] = [];
        for (let n = 1; n <= doc.numPages && live; n++) {
          const canvas = await renderPage(doc, n, 1.5);
          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
          if (blob) out.push({ url: URL.createObjectURL(blob), w: canvas.width, h: canvas.height });
        }
        void doc.loadingTask.destroy();
        if (!live) return out.forEach((s) => URL.revokeObjectURL(s.url));
        setShots((old) => {
          old.forEach((s) => URL.revokeObjectURL(s.url));
          return out;
        });
        setProblem("");
      } catch (e) {
        if (live) setProblem(e instanceof TypeError ? "Couldn’t download a font the file needs. Check your connection." : "Couldn’t draw the preview.");
      } finally {
        if (live) setDrawing(false);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [key]);

  useEffect(() => () => setShots((old) => (old.forEach((s) => URL.revokeObjectURL(s.url)), [])), []);

  if (problem) return <Note tone="warn">{problem}</Note>;
  const each = new Map<Sheet, number>();
  return (
    <div className="flex flex-col gap-2">
      <ol className={cn("relative grid gap-4", large ? "grid-cols-1" : "grid-cols-[repeat(auto-fill,minmax(180px,1fr))]", drawing && shots.length > 0 && "opacity-60 transition-opacity")} aria-busy={drawing}>
        {shots.map((s, i) => {
          const p = pages[i];
          if (!p) return null;
          const n = (each.get(p.sheet) ?? 0) + 1;
          each.set(p.sheet, n);
          const wide = s.w > s.h;
          return (
            <li key={s.url} className={cn("flex flex-col gap-1.5", wide && !large && "col-span-2 max-sm:col-span-1")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt={`Page ${i + 1}: ${p.sheet.name}, page ${n} of ${p.of}`} width={s.w} height={s.h} className="h-auto w-full rounded-md border border-border bg-white shadow-sm" />
              <span className="text-xs text-muted-foreground">
                {p.sheet.name} · page {n} of {p.of}
              </span>
            </li>
          );
        })}
      </ol>
      {!shots.length && (
        <div className="grid aspect-[3/2] place-items-center rounded-xl bg-muted">
          <LoaderCircle aria-label="Drawing the preview" className="size-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {pages.length > PREVIEW_PAGES && <p className="text-xs text-muted-foreground">Showing the first {PREVIEW_PAGES} pages. The download has all {pages.length}.</p>}
    </div>
  );
}
