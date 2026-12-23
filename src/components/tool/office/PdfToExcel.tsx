"use client";

/** PDF to Excel: finds the tables on each page, shows where the columns are cut, and saves them as sheets. */
import { Check, Copy, Download, FileText, LoaderCircle, Minus, Pencil, Plus, RefreshCw, ScanLine, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aiMessage, sampleFile, useAi, WaitBlock } from "@/components/tool/ai/parts";
import { many, TextButton, Tick } from "@/components/tool/data/match/parts";
import { Main, Settings, SwitchRow } from "@/components/tool/design/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { firstLoad } from "@/lib/ai/models";
import { UNSURE, wordsIn } from "@/lib/ai/ocr";
import { Stopped } from "@/lib/ai/pool";
import { copyRich } from "@/lib/clipboard";
import { downloadBlob } from "@/lib/image/process";
import { sheetNames, xlsxBlob } from "@/lib/office/out";
import { asExcel, copyTables, doubts, findTables, type Fix, type Found, goesOn, type Joined, joinPieces, kindsOf, linesFrom, type Piece, readRuling, readWords, recut, scanWords, styleOf, type TableRow, tablesFile, withFixes, type Word } from "@/lib/office/pdf-tables";
import { baseName, isPdf, MAX_PDF_BYTES } from "@/lib/pdf/open";
import { openForRender, renderError, renderPage } from "@/lib/pdf/render";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { Grid, type GridCell, type GridRow, Hint, listOf, paint, Sum, useSay, Warn, Working } from "./parts";

const ACCEPT = [".pdf", "application/pdf"];
const MAX_PAGES = 500;
/** A page without tables and with fewer letters than this is most likely a picture of a page. */
const FEW = 40;

interface Page {
  n: number;
  /** In points. For a scan that was turned, the size after turning. */
  w: number;
  h: number;
  /** Where the words end. The empty part below isn't shown. */
  end: number;
  scan: "no" | "waiting" | "read";
  /** For a scan: the picture that was read, and how far the paper leaned. */
  url: string;
  tilt: number;
}
interface Table {
  id: string;
  page: number;
  name: string;
  on: boolean;
  found: Found;
  x: number[];
  scan: boolean;
  fixes: Record<string, Fix>;
  /** Rows compared with the page. */
  right: number[];
}
interface Doc {
  file: File;
  total: number;
  pages: Page[];
  tables: Table[];
  sample: boolean;
}
interface View {
  /** The cells as they were read. */
  raw: TableRow[];
  rows: TableRow[];
  /** Columns to check in each row. */
  ask: number[][];
  /** Rows still to check. */
  left: number[];
}

/** Work that depends on one table is kept until that table changes, so dragging a line stays quick. */
const views = new WeakMap<Table, View>();
function viewOf(t: Table): View {
  let v = views.get(t);
  if (!v) {
    const raw = recut(t.found, t.x);
    const ask = t.scan ? doubts(raw, UNSURE) : [];
    views.set(t, (v = { raw, ask, rows: withFixes(raw, t.fixes), left: ask.flatMap((a, i) => (a.length && !t.right.includes(i) ? [i] : [])) }));
  }
  return v;
}
const tablesOn = (page: number, found: Found[], scan: boolean): Table[] => found.map((f, i) => ({ id: `${page}-${i}`, page, name: f.name, on: !f.weak, found: f, x: f.x, scan, fixes: {}, right: [] }));
const endOf = (words: Word[], h: number) => Math.min(h, words.reduce((a, w) => Math.max(a, w.y), 0) + 40);
const inOrder = (l: Table[]) => l.sort((a, b) => a.page - b.page || a.found.top - b.found.top);
const nameOf = (t: Table, all: Table[]) => t.name || `Table ${all.indexOf(t) + 1}`;
const pageList = (l: number[]) => `${l.length === 1 ? "Page" : "Pages"} ${l.length > 8 ? `${l.slice(0, 7).join(", ")} and ${l.length - 7} more` : listOf(l.map(String))}`;

export function PdfToExcel() {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [busy, setBusy] = useState<{ name: string; done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const turn = useRef(0);

  const add = useCallback(async ([file, more]: File[], sample = false) => {
    if (!file) return;
    if (!isPdf(file)) return setError(`${file.name} isn’t a PDF. This tool takes PDF files.`);
    if (file.size > MAX_PDF_BYTES) return setError(`${file.name} is ${formatBytes(file.size)}. The limit is 50 MB.`);
    const mine = ++turn.current;
    setError("");
    setDoc(null);
    setBusy({ name: file.name, done: 0, total: 0 });
    try {
      const pdf = await openForRender(file);
      const { OPS } = await import("pdfjs-dist");
      const count = Math.min(pdf.numPages, MAX_PAGES);
      const pages: Page[] = [];
      const tables: Table[] = [];
      for (let n = 1; n <= count; n++) {
        if (turn.current !== mine) return;
        setBusy({ name: file.name, done: n - 1, total: count });
        const page = await pdf.getPage(n);
        const { width: w, height: h } = page.getViewport({ scale: 1 });
        const words = await readWords(page);
        const found = words.length ? findTables(linesFrom(words), await readRuling(page, OPS)) : [];
        const scan = !found.length && words.reduce((a, x) => a + x.s.length, 0) < FEW;
        tables.push(...tablesOn(n, found, false));
        pages.push({ n, w, h, end: endOf(words, h), scan: scan ? "waiting" : "no", url: "", tilt: 0 });
        page.cleanup();
      }
      if (turn.current !== mine) return;
      setDoc({ file, total: pdf.numPages, pages, tables, sample });
      if (more) setError("This tool takes one PDF at a time, so only the first one is open.");
    } catch (e) {
      if (turn.current === mine) setError(`${file.name} can’t be used: ${renderError(e)}.`);
    } finally {
      if (turn.current === mine) setBusy(null);
    }
  }, []);
  useEffect(() => () => void turn.current++, []);
  useHandoff(add);

  if (doc)
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <ErrorNote text={error} />
        <Editor
          key={turn.current}
          doc={doc}
          onDoc={setDoc}
          onFiles={(f) => void add(f)}
          onClose={() => {
            setDoc(null);
            setError("");
          }}
        />
      </div>
    );
  const sample = (name: string) => void sampleFile(name, name, "application/pdf").then((f) => add([f], true), (e) => setError(aiMessage(e)));
  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={error} />
      <Dropzone accept={ACCEPT} multiple={false} onFiles={(f) => void add(f)} title="Drop a PDF with tables" noun={["a PDF", "PDFs"]} hint="Up to 50 MB. It stays on your device." />
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => sample("price-list.pdf")} disabled={!!busy}>
            Try the sample
          </Button>
          <Button variant="outline" onClick={() => sample("price-list-scan.pdf")} disabled={!!busy}>
            Try a scanned sample
          </Button>
        </div>
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">Scanned pages work too. The first time, that loads {firstLoad(["find", "read"])} MB, which your browser then keeps.</p>
        <p role="status" className="text-sm tabular-nums text-muted-foreground">
          {busy && (busy.total > 1 ? `Looking for tables, page ${busy.done + 1} of ${busy.total}…` : `Opening ${busy.name}…`)}
        </p>
      </div>
    </div>
  );
}

function Editor({ doc, onDoc, onFiles, onClose }: { doc: Doc; onDoc: React.Dispatch<React.SetStateAction<Doc | null>>; onFiles: (f: File[]) => void; onClose: () => void }) {
  const { file, pages, tables, total } = doc;
  const [at, setAt] = useState(() => (tables.find((t) => t.on) ?? tables[0])?.id ?? "");
  const [join, setJoin] = useState(true);
  const [one, setOne] = useState(false);
  const [numbers, setNumbers] = useState(true);
  const [making, setMaking] = useState(false);
  const [step, setStep] = useState({ page: 0, line: 0, lines: 0 });
  const [problem, setProblem] = useState("");
  const [none, setNone] = useState<number[]>([]);
  const { wait, run, cancel } = useAi(["find", "read"]);
  const [say, message] = useSay();
  const live = useRef(doc);
  useEffect(() => {
    live.current = doc;
  });
  // The pictures of scanned pages are let go with the file.
  useEffect(() => () => live.current.pages.forEach((p) => p.url && URL.revokeObjectURL(p.url)), []);

  const change = (id: string, f: (t: Table) => Partial<Table>) => onDoc((d) => d && { ...d, tables: d.tables.map((t) => (t.id === id ? { ...t, ...f(t) } : t)) });
  const now = tables.find((t) => t.id === at) ?? tables[0];

  const { sheets, names } = useMemo(() => {
    const on = tables.filter((t) => t.on);
    const pieces = on.map((t, i): Piece => ({ id: t.id, page: t.page, name: nameOf(t, tables), x: t.x, rows: viewOf(t).rows, first: on[i - 1]?.page !== t.page, last: on[i + 1]?.page !== t.page })).filter((p) => p.rows.length);
    const s = joinPieces(pieces, join);
    return { sheets: s, names: sheetNames(s.map((x) => x.name)) };
  }, [tables, join]);
  // Two parts of one table stop joining when their columns are made different.
  const apart = useMemo(() => {
    const on = tables.filter((t) => t.on);
    const as = (t: Table, x: number[], i: number): Piece => ({ id: t.id, page: t.page, name: "", x, rows: [], first: on[i - 1]?.page !== t.page, last: on[i + 1]?.page !== t.page });
    return on.some((t, i) => i > 0 && goesOn(as(on[i - 1], on[i - 1].found.x, i - 1), as(t, t.found.x, i)) && !goesOn(as(on[i - 1], on[i - 1].x, i - 1), as(t, t.x, i)));
  }, [tables]);
  const tab = Math.max(0, sheets.findIndex((s) => s.rows.some((r) => r.from === now?.id)));
  const rows = sheets.reduce((a, s) => a + s.rows.length - 1, 0);
  const left = tables.reduce((a, t) => a + (t.on ? viewOf(t).left.length : 0), 0);
  const over = sheets.filter((s) => s.pages.length > 1);

  const scans = pages.filter((p) => p.scan === "waiting").map((p) => p.n);
  const allScans = scans.length === pages.length;
  const readScans = async () => {
    setProblem("");
    const empty: number[] = [];
    try {
      await run(async ({ pool, onDone, signal }) => {
        const { readFile } = await import("@/lib/ai/ocr-run");
        for (const [i, n] of scans.entries()) {
          setStep({ page: i + 1, line: 0, lines: 0 });
          const r = await readFile(file, n, 0, pool, (line, lines) => {
            if (signal.aborted) return;
            setStep({ page: i + 1, line, lines });
            onDone((i + (lines ? 0.15 + (line / lines) * 0.85 : 0.02)) / scans.length);
          });
          if (signal.aborted) throw new Stopped();
          const p = pages.find((x) => x.n === n)!;
          const [w, h] = r.turns % 2 ? [p.h, p.w] : [p.w, p.h];
          const { words, tilt } = scanWords(wordsIn(r.lines).map((x) => x[1]), r.width / w);
          const found = r.found ? tablesOn(n, findTables(linesFrom(words), { H: [], V: [] }), true) : [];
          if (!found.length) empty.push(n);
          const url = URL.createObjectURL(r.shown);
          onDoc((d) => d && { ...d, pages: d.pages.map((x) => (x.n === n ? { ...x, w, h, end: endOf(words, h), tilt, url, scan: "read" } : x)), tables: inOrder([...d.tables.filter((t) => t.page !== n), ...found]) });
          if (found.length) setAt((was) => was || found[0].id);
        }
      });
    } catch (e) {
      setProblem(aiMessage(e));
    } finally {
      if (empty.length) setNone((l) => [...l, ...empty]);
    }
  };

  const save = async () => {
    setMaking(true);
    await paint();
    try {
      const name = `${baseName(file.name)}.xlsx`;
      downloadBlob(xlsxBlob(await tablesFile(sheets, one ? ["Tables"] : names, { numbers, one })), name);
      say(`Saved ${name}.`);
    } catch (e) {
      console.error(e);
      say("The file couldn’t be made. Your device may be low on memory.");
    } finally {
      setMaking(false);
    }
  };
  const copy = async () => {
    const { text, html } = copyTables(one ? sheets : [sheets[tab]], numbers);
    say((await copyRich(html, text)) ? "Copied. Paste it into Excel." : "Your browser blocked copying. Download the Excel file instead.");
  };

  const read = pages.some((p) => p.scan === "read");
  const label = () => {
    const line = step.lines ? `line ${Math.min(step.lines, step.line + 1)} of ${step.lines}` : "looking for text";
    const text = scans.length > 1 ? `Page ${step.page} of ${scans.length}, ${line}` : line;
    return text[0].toUpperCase() + text.slice(1);
  };
  const waiting = wait && <WaitBlock wait={wait} doing="Reading the scan" label={label} onCancel={cancel} />;

  return (
    <>
      <div
        className="motion-enter flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 pr-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
        }}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent">{read || allScans ? <ScanLine className="size-5" aria-hidden="true" /> : <FileText className="size-5" aria-hidden="true" />}</span>
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-[15px] font-semibold">{file.name}</p>
          <p role="status" className="text-[13px] text-muted-foreground">
            {many(total, "page")} · {allScans ? "a scan" : `${many(tables.length, "table")} found`}
            {read && ", with words read from the picture"}
            {doc.sample && " · made-up sample"}
          </p>
        </div>
        <Button variant="outline" onClick={onClose}>
          <RefreshCw aria-hidden="true" /> Change file
        </Button>
      </div>
      <ErrorNote text={problem} />
      {total > pages.length && <Warn>Only the first {pages.length} pages were looked at. Split the PDF to use the rest.</Warn>}

      {!tables.length ? (
        <Main label="Tables" className="flex-none">
          {waiting ? (
            <div className="-m-5">{waiting}</div>
          ) : scans.length > 0 ? (
            <div className="flex flex-col items-start gap-3">
              <h2 className="text-lg font-semibold">{allScans ? "This PDF is a scan" : "No tables found yet"}</h2>
              <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
                {allScans ? "Its pages are pictures, so the words have to be read first." : `${pageList(scans)} ${scans.length === 1 ? "looks" : "look"} like a scan, so the words there have to be read first.`} That happens on your device. The first time, it loads {firstLoad(["find", "read"])} MB, which your browser then keeps.
              </p>
              <Button size="lg" onClick={() => void readScans()}>
                <ScanLine aria-hidden="true" /> Read {many(scans.length, "page")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <h2 className="text-lg font-semibold">No tables found</h2>
              <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">This tool looks for text in rows and columns, with at least three rows. A table that’s a picture on a page with other text isn’t found yet.</p>
              <p className="text-sm text-muted-foreground">
                <Link href="/pdf-to-text" className="font-medium text-foreground underline underline-offset-4">
                  PDF to text
                </Link>{" "}
                can copy all the words instead.
              </p>
            </div>
          )}
        </Main>
      ) : (
        <>
          {waiting ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-card">{waiting}</div>
          ) : (
            scans.length > 0 && (
              <Warn>
                <p>
                  {pageList(scans)} {scans.length === 1 ? "looks like a scan" : "look like scans"}. The words can be read from the picture. The first time, that loads {firstLoad(["find", "read"])} MB.
                </p>
                <Button variant="outline" size="sm" className="mt-2.5" onClick={() => void readScans()}>
                  <ScanLine aria-hidden="true" /> Read {many(scans.length, "page")}
                </Button>
              </Warn>
            )
          )}
          {none.length > 0 && <Hint>No tables were found on {pageList(none).toLowerCase()}.</Hint>}
          <List tables={tables} at={now.id} onAt={setAt} onTick={(ids, on) => onDoc((d) => d && { ...d, tables: d.tables.map((t) => (ids.includes(t.id) ? { ...t, on } : t)) })} />
          <div className="flex flex-wrap items-start gap-4">
            <PagePanel key={now.id} file={file} page={pages.find((p) => p.n === now.page)!} table={now} tables={tables} onAt={setAt} onTable={(f) => change(now.id, f)} />
            <Settings label="Settings">
              <Section title="Tables">
                <SwitchRow
                  id="pdf-join"
                  label="Join a table that runs over pages"
                  hint={join && apart ? "Two parts have different numbers of columns now, so they stay apart" : join && over.length ? "Headings that repeat on the next page are left out" : "When it goes on at the top of the next page"}
                  checked={join}
                  onChange={setJoin}
                />
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Put them on</span>
                  <Segmented<"tabs" | "one">
                    label="Put them on"
                    value={one ? "one" : "tabs"}
                    options={[
                      { value: "tabs", label: "A sheet for each" },
                      { value: "one", label: "All on one sheet" },
                    ]}
                    onChange={(v) => setOne(v === "one")}
                  />
                </div>
                <SwitchRow id="pdf-numbers" label="Turn numbers into numbers" hint="Codes that start with 0, such as 00417, stay as text" checked={numbers} onChange={setNumbers} />
              </Section>
              <section className="flex flex-col gap-3 border-t border-border px-5 py-4">
                <Sum title={`${many(sheets.length, "table")}, ${many(rows, "row")}`} line={[one || sheets.length < 2 ? "on one sheet" : `on ${sheets.length} sheets`, left ? `${many(left, "row")} to check` : ""].filter(Boolean).join(", ")} />
                <Button size="lg" disabled={!sheets.length || making || !!wait} onClick={() => void save()}>
                  <Working on={making}>
                    <Download aria-hidden="true" />
                  </Working>
                  {making ? "Making it…" : "Download Excel file"}
                </Button>
                <Button variant="outline" disabled={!sheets.length || !!wait} onClick={() => void copy()}>
                  <Copy aria-hidden="true" /> {one && sheets.length > 1 ? "Copy these tables" : "Copy this table"}
                </Button>
                {wait ? <Hint>You can download or copy when every page has been read.</Hint> : read && <Hint>Reading a scan can go wrong. Check prices and codes before you use them.</Hint>}
              </section>
            </Settings>
          </div>
          <NewSheet sheets={sheets} names={names} tab={tab} one={one} numbers={numbers} tables={tables} onAt={setAt} onTable={change} />
        </>
      )}
      {message}
    </>
  );
}

function List({ tables, at, onAt, onTick }: { tables: Table[]; at: string; onAt: (id: string) => void; onTick: (ids: string[], on: boolean) => void }) {
  const all = tables.every((t) => t.on);
  return (
    <div className="flex flex-col gap-2">
      <ul aria-label="Tables found" className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-2.5 overflow-y-auto p-px">
        {tables.map((t) => {
          const v = viewOf(t);
          const name = nameOf(t, tables);
          return (
            <li key={t.id} className={cn("flex min-w-0 items-center rounded-xl border border-border bg-card pl-3 transition", t.id === at && "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]")}>
              <button type="button" role="checkbox" aria-checked={t.on} aria-label={`Use ${name}`} onClick={() => onTick([t.id], !t.on)} className="-m-1 grid size-9 shrink-0 place-items-center rounded-md">
                <Tick on={t.on} />
              </button>
              <button type="button" aria-pressed={t.id === at} onClick={() => onAt(t.id)} className={cn("min-w-0 flex-1 px-2.5 py-3 text-left", !t.on && "opacity-60")}>
                <b className="block truncate text-[14.5px] font-semibold">{name}</b>
                <span className="block truncate text-[13px] text-muted-foreground">
                  Page {t.page}, {many(Math.max(0, v.rows.length - 1), "row")}
                  {v.left.length > 0 && `, ${v.left.length} to check`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {(tables.length > 5 || tables.some((t) => t.found.weak)) && (
        <p className="text-[13px] text-muted-foreground">
          {tables.some((t) => t.found.weak) && "Ones that may not be tables start unticked. "}
          {tables.length > 5 && <TextButton onClick={() => onTick(tables.map((t) => t.id), !all)}>{all ? "Untick all" : "Tick all"}</TextButton>}
        </p>
      )}
    </div>
  );
}

const pc = (v: number, of: number) => `${(v / of) * 100}%`;
/** The narrowest a column can be, in points. */
const NARROW = 8;

function PagePanel({ file, page, table: t, tables, onAt, onTable }: { file: File; page: Page; table: Table; tables: Table[]; onAt: (id: string) => void; onTable: (f: (t: Table) => Partial<Table>) => void }) {
  const url = usePicture(file, page);
  const box = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState(0);
  const drag = useRef(0);
  const { x } = t;
  // The box stands a little away from the letters.
  const [x0, x1] = [Math.max(1, x[0] - 4), Math.min(page.w - 1, x.at(-1)! + 4)];
  const high = Math.max(page.end, t.found.bottom + 10);
  const v = viewOf(t);
  const moved = x.length !== t.found.x.length || x.some((n, i) => n !== t.found.x[i]);

  // Rows keep their checks when a line is moved, unless there are more or fewer columns or rows.
  const lay = (f: (x: number[]) => number[]) =>
    onTable((was) => {
      const next = f(was.x);
      const same = next.length === was.x.length && recut(was.found, next).length === viewOf(was).raw.length;
      return { x: next, ...(same ? {} : { fixes: {}, right: [] }) };
    });
  const move = (k: number, to: number) => lay((l) => l.map((n, i) => (i === k ? Math.max(l[k - 1] + NARROW, Math.min(l[k + 1] - NARROW, to)) : n)));
  const add = () => {
    let k = 1;
    for (let i = 1; i < x.length; i++) if (x[i] - x[i - 1] > x[k] - x[k - 1]) k = i;
    lay((l) => [...l.slice(0, k), (l[k] + l[k - 1]) / 2, ...l.slice(k)]);
    setLine(k);
  };
  const less = (k: number) => {
    lay((l) => l.filter((_, i) => i !== k));
    setLine(0);
  };

  return (
    <Main label="The page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Page {t.page}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={add} disabled={x.length > 60}>
            <Plus aria-hidden="true" /> Add a line
          </Button>
          <Button variant="outline" size="sm" disabled={x.length < 4} onClick={() => less(line > 0 && line < x.length - 1 ? line : x.length - 2)}>
            <Minus aria-hidden="true" /> Remove a line
          </Button>
          <Button variant="outline" size="sm" disabled={!moved} onClick={() => lay(() => t.found.x)}>
            <Undo2 aria-hidden="true" /> Reset
          </Button>
        </div>
      </div>
      {v.left.length > 0 && (
        <Warn>
          <b>{many(v.left.length, "row needs", "rows need")} a look.</b> {v.left.length === 1 ? "It’s" : "They’re"} marked on the page. Compare {v.left.length === 1 ? "it" : "them"} with the sheet below and fix any mistakes there. Tick each row when it’s right.
        </Warn>
      )}
      <div ref={box} className="relative w-full overflow-hidden rounded-xl border border-border bg-white" style={{ aspectRatio: `${page.w} / ${high}` }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Page ${t.page} of the PDF`} draggable={false} className="absolute inset-x-0 top-0 w-full select-none" style={page.tilt ? { transform: `rotate(${-page.tilt}rad)`, transformOrigin: "0 0" } : undefined} />
        ) : (
          <LoaderCircle aria-label={`Drawing page ${t.page}`} className="absolute inset-0 m-auto size-5 animate-spin text-zinc-500" />
        )}
        {tables
          .filter((o) => o.page === t.page && o !== t)
          .map((o) => (
            <button
              key={o.id}
              type="button"
              aria-label={`Show the lines of ${nameOf(o, tables)}`}
              onClick={() => onAt(o.id)}
              className="absolute rounded-md border-[1.5px] border-dashed border-zinc-500 hover:bg-blue-600/10"
              style={{ left: pc(o.x[0], page.w), top: pc(o.found.top, high), width: pc(o.x.at(-1)! - o.x[0], page.w), height: pc(o.found.bottom - o.found.top, high) }}
            />
          ))}
        {v.left.map((i) => (
          <span key={i} aria-hidden="true" className="absolute bg-amber-400/25" style={{ left: pc(x0, page.w), top: pc(v.raw[i].top - 1.5, high), width: pc(x1 - x0, page.w), height: pc(v.raw[i].bottom - v.raw[i].top + 3, high) }} />
        ))}
        <div className={cn("pointer-events-none absolute rounded-md border-2 border-zinc-900", !t.on && "border-dashed")} style={{ left: pc(x0, page.w), top: pc(t.found.top - 2, high), width: pc(x1 - x0, page.w), height: pc(t.found.bottom - t.found.top + 4, high) }}>
          {x.slice(1, -1).map((n, i) => {
            const k = i + 1;
            return (
              <span
                key={k}
                role="slider"
                tabIndex={0}
                aria-orientation="horizontal"
                aria-label={`Line between columns ${k} and ${k + 1}`}
                aria-valuemin={Math.round(x[k - 1] + NARROW)}
                aria-valuemax={Math.round(x[k + 1] - NARROW)}
                aria-valuenow={Math.round(n)}
                onFocus={() => setLine(k)}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.preventDefault();
                  e.currentTarget.focus({ preventScroll: true });
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = k;
                }}
                onPointerMove={(e) => {
                  if (drag.current !== k || !box.current) return;
                  const r = box.current.getBoundingClientRect();
                  move(k, ((e.clientX - r.left) / r.width) * page.w);
                }}
                onPointerUp={() => (drag.current = 0)}
                onPointerCancel={() => (drag.current = 0)}
                onKeyDown={(e) => {
                  const d = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key];
                  if (d) {
                    e.preventDefault();
                    move(k, n + d * (e.shiftKey ? 5 : 1));
                  } else if ((e.key === "Delete" || e.key === "Backspace") && x.length > 3) {
                    e.preventDefault();
                    less(k);
                  }
                }}
                className="group pointer-events-auto absolute -inset-y-3 w-5 -translate-x-1/2 cursor-ew-resize touch-none outline-none"
                style={{ left: pc(n - x0, x1 - x0) }}
              >
                <span className="absolute inset-y-3 left-1/2 w-0.5 -translate-x-1/2 bg-blue-600" />
                <span className="absolute left-1/2 top-0 size-3.5 -translate-x-1/2 rounded bg-blue-600 ring-2 ring-white group-hover:scale-110 group-focus-visible:ring-4 group-focus-visible:ring-blue-300" />
              </span>
            );
          })}
        </div>
      </div>
      <Hint>Words in the wrong column? Drag a line on the page. You can also press the arrow keys. The sheet below follows.</Hint>
    </Main>
  );
}

/** The page as a picture. A scan keeps the one its words were read from. */
function usePicture(file: File, page: Page): string {
  const [made, setMade] = useState("");
  useEffect(() => {
    if (page.url) return;
    let live = true;
    let url = "";
    void (async () => {
      try {
        const c = await renderPage(await openForRender(file), page.n, Math.min(3, 1500 / page.w));
        const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
        c.width = c.height = 0;
        if (!blob || !live) return;
        setMade((url = URL.createObjectURL(blob)));
      } catch (e) {
        console.error(e);
      }
    })();
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, page.n, page.w, page.url]);
  return page.url || made;
}

function NewSheet({ sheets, names, tab, one, numbers, tables, onAt, onTable }: { sheets: Joined[]; names: string[]; tab: number; one: boolean; numbers: boolean; tables: Table[]; onAt: (id: string) => void; onTable: (id: string, f: (t: Table) => Partial<Table>) => void }) {
  const byId = new Map(tables.map((t) => [t.id, t]));
  const grid = (s: Joined, base: number) => {
    const style = styleOf(s.rows);
    const kinds = kindsOf(s.rows, numbers, style);
    const asks = s.rows.some((r) => viewOf(byId.get(r.from)!).ask[r.at]?.length);
    const cellsOf = (r: Joined["rows"][number], n: number): { cells: GridCell[]; todo: boolean; last: React.ReactNode } => {
      const t = byId.get(r.from)!;
      const v = viewOf(t);
      const ask = v.ask[r.at] ?? [];
      const todo = v.left.includes(r.at);
      return {
        todo,
        cells: r.cells.map((c, k): GridCell => {
          const num = n > base && kinds[k] !== "Text";
          if (!todo || !ask.includes(k)) return { v: num ? asExcel(c, style) : c, num: num && asExcel(c, style) !== c ? true : kinds[k] === "Number" && n > base };
          const was = v.raw[r.at].cells[k];
          const key = `${r.at},${k}`;
          const text = t.fixes[key]?.was === was ? t.fixes[key].now : was;
          return {
            className: "max-w-none",
            v: (
              <Input
                value={text}
                aria-label={`${s.rows[0].cells[k] || `Column ${k + 1}`} in row ${n}`}
                autoComplete="off"
                spellCheck={false}
                style={{ width: `${Math.max(9, Math.min(44, text.length + 3))}ch` }}
                className="h-8 max-w-[70vw] border-amber-500 px-2 text-[13.5px] font-normal"
                onChange={(e) => onTable(t.id, (x) => ({ fixes: { ...x.fixes, [key]: { was, now: e.target.value } } }))}
              />
            ),
          };
        }),
        last: todo ? (
          <Button variant="outline" size="icon" className="size-8" title="This row is right" aria-label={`Row ${n} is right`} onClick={() => onTable(t.id, (x) => ({ right: [...x.right, r.at] }))}>
            <Check aria-hidden="true" />
          </Button>
        ) : ask.length ? (
          <Button variant="ghost" size="icon" className="size-8" title="Change this row" aria-label={`Change row ${n}`} onClick={() => onTable(t.id, (x) => ({ right: x.right.filter((i) => i !== r.at) }))}>
            <Pencil aria-hidden="true" />
          </Button>
        ) : null,
      };
    };
    const head = cellsOf(s.rows[0], base);
    const view = s.rows.slice(1).map((r, i): GridRow => {
      const n = base + i + 1;
      const c = cellsOf(r, n);
      return { key: `${r.from}-${r.at}`, n, className: c.todo ? "bg-amber-500/15" : undefined, cells: asks ? [c.last, ...c.cells] : c.cells };
    });
    return (
      <Grid
        key={s.rows[0].from}
        label={s.name}
        first={asks ? 400 : 50}
        heads={[...(asks ? [{ name: head.last ?? "Right?" }] : []), ...head.cells.map((c, k) => ({ name: (c as { v: React.ReactNode }).v || <em className="font-normal">no name</em>, tag: kinds[k], num: kinds[k] === "Number" }))]}
        rows={view}
      />
    );
  };
  // On one sheet, each table starts after the one above and an empty row.
  const starts = sheets.reduce<number[]>((a, s) => [...a, a.at(-1)! + s.rows.length + 1], [1]);
  const marked = tables.filter((t) => t.on && viewOf(t).left.length > 0);
  const shown = one ? marked : marked.filter((t) => sheets[tab]?.rows.some((r) => r.from === t.id));
  return (
    <section aria-label="The new sheet" className="motion-enter flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">The new sheet</h2>
        {shown.reduce((a, t) => a + viewOf(t).left.length, 0) > 2 && (
          <Button variant="outline" size="sm" onClick={() => shown.forEach((t) => onTable(t.id, (x) => ({ right: [...x.right, ...viewOf(t).left] })))}>
            <Check aria-hidden="true" /> All rows are right
          </Button>
        )}
      </div>
      {!sheets.length ? (
        <Hint>Tick a table to see it here.</Hint>
      ) : one ? (
        <>
          {sheets.map((s, i) => grid(s, starts[i]))}
          {sheets.length > 1 && <Hint>The tables sit under each other on one sheet, with an empty row between them.</Hint>}
        </>
      ) : (
        <>
          {grid(sheets[tab], 1)}
          <div role="group" aria-label="Sheets in the new file" className="flex flex-wrap gap-2">
            {sheets.map((s, i) => (
              <button
                key={s.rows[0].from}
                type="button"
                aria-pressed={i === tab}
                onClick={() => onAt(s.rows[0].from)}
                className="max-w-56 truncate rounded-lg border border-border px-3 py-1.5 text-[13px] text-muted-foreground transition hover:border-input aria-pressed:border-input aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-foreground"
              >
                {names[i]}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
