"use client";

/** Combine Excel files: many files go in, and one long sheet or one file with many sheets comes out. */
import { ArrowUp, Check, Download, FileSpreadsheet, Plus, X } from "lucide-react";
import { useCallback, useDeferredValue, useMemo, useRef, useState } from "react";
import { many } from "@/components/tool/data/match/parts";
import { Main, Settings, SwitchRow } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { downloadBlob } from "@/lib/image/process";
import { type Book, type SheetTable, shown } from "@/lib/match/table";
import { addPiece, combinedName, dropPiece, labels, lines, makeLong, makeTabs, MAX_PIECES, mixed, type OutCol, ownColumn, type Piece, setColumn, tabNames, tooLong, unused } from "@/lib/office/combine";
import { sheetNames, xlsxBlob } from "@/lib/office/out";
import { bareCells } from "@/lib/office/values";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { ACCEPT, BareNote, cantOpen, firstSheet, Grid, HeadRow, Hint, listOf, openBook, paint, ready, sheetItems, Start, Sum, useSay, Warn, Working } from "./parts";
import { combineSample } from "./samples";

let ids = 0;
const pieceOf = (book: Book, sheet: SheetTable): Piece => ({ id: `p${++ids}`, book, sheet: ready(sheet) });
interface Job {
  pieces: Piece[];
  cols: OutCol[];
}
const extend = (job: Job, more: Piece[]): Job =>
  more.reduce<Job>((j, p) => ({ pieces: [...j.pieces, p], cols: addPiece(j.cols, j.pieces, p) }), job);
/** Puts another sheet in a piece's place. The other files keep the columns that were chosen for them. */
const swap = (job: Job, id: string, sheet: SheetTable): Job => {
  const at = job.pieces.findIndex((p) => p.id === id);
  const next = { ...job.pieces[at], sheet: ready(sheet) };
  const others = job.pieces.filter((p) => p.id !== id);
  return { pieces: job.pieces.map((p) => (p.id === id ? next : p)), cols: addPiece(dropPiece(job.cols, id), others, next) };
};
const EMPTY: Job = { pieces: [], cols: [] };

export function CombineExcel() {
  const [job, setJob] = useState<Job>(EMPTY);
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const now = useRef(job);
  now.current = job;

  const add = useCallback(async (files: File[]) => {
    const said: string[] = [];
    const more: Piece[] = [];
    for (const [i, f] of files.entries()) {
      if (now.current.pieces.length + more.length >= MAX_PIECES) {
        said.push(`Up to ${MAX_PIECES} files fit at a time. The rest were left out.`);
        break;
      }
      setBusy(files.length > 1 ? `Opening ${i + 1} of ${files.length}…` : `Opening ${f.name}…`);
      await paint();
      try {
        const b = await openBook(f);
        more.push(pieceOf(b, firstSheet(b)));
      } catch (e) {
        said.push(cantOpen(f.name, e));
      }
    }
    setBusy("");
    setErrors(said);
    if (more.length) setJob((j) => extend(j, more));
  }, []);
  useHandoff(add);
  const { open, input } = useFiles({ accept: ACCEPT.join(","), multiple: true, on: job.pieces.length > 0, onFiles: add });

  const notes = errors.map((t) => <ErrorNote key={t} text={t} />);
  if (!job.pieces.length)
    return (
      <div className="flex flex-col gap-4">
        {notes}
        <Start multiple title="Drop the files to combine" hint="Excel and CSV files, up to 50 at a time. They stay on your device." busy={busy} onFiles={add} onSample={() => setJob(extend(EMPTY, combineSample().map((b) => pieceOf(b, b.sheets[0]))))} />
      </div>
    );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {input}
      {notes}
      <Editor job={job} busy={busy} onJob={setJob} onAdd={open} />
    </div>
  );
}

function Editor({ job, busy, onJob, onAdd }: { job: Job; busy: string; onJob: (j: Job) => void; onAdd: () => void }) {
  const { pieces, cols } = job;
  const [mode, setMode] = useState<"long" | "tabs">("long");
  const [from, setFrom] = useState(true);
  const [totals, setTotals] = useState(true);
  const [repeats, setRepeats] = useState(false);
  const [tab, setTab] = useState(0);
  const [saving, setSaving] = useState(false);
  const [say, message] = useSay();
  const long = mode === "long";

  const live = useMemo(() => cols.filter((c) => pieces.some((p) => c.at[p.id] != null)), [cols, pieces]);
  const all = useMemo(() => lines(pieces, { totals, repeats }), [pieces, totals, repeats]);
  const label = useMemo(() => labels(pieces), [pieces]);
  const bare = useMemo(() => pieces.reduce((a, p) => a + bareCells(p.sheet), 0), [pieces]);
  const over = long && tooLong(all.lines.length);

  const run = async () => {
    setSaving(true);
    await paint();
    try {
      const name = combinedName(pieces);
      downloadBlob(xlsxBlob(long ? await makeLong(pieces, live, all.lines, from) : await makeTabs(pieces)), name);
      say(`Saved ${name}.`);
    } catch (e) {
      console.error(e);
      say("The file couldn’t be made. Your device may be low on memory.");
    } finally {
      setSaving(false);
    }
  };
  const up = (i: number) => {
    const next = [...pieces];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onJob({ ...job, pieces: next });
  };

  return (
    <>
      <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {pieces.map((p, i) => (
          <FileCard
            key={p.id}
            piece={p}
            label={label[i]}
            first={i === 0}
            only={pieces.length === 1}
            onUp={() => up(i)}
            onDrop={() => onJob({ pieces: pieces.filter((x) => x !== p), cols: dropPiece(cols, p.id) })}
            onSheet={(s) => onJob(swap(job, p.id, s))}
            onAll={() => onJob(extend(job, p.book.sheets.filter((s) => !pieces.some((q) => q.book.id === p.book.id && q.sheet.id === s.id)).slice(0, MAX_PIECES - pieces.length).map((s) => pieceOf(p.book, s))))}
            rest={p.book.sheets.filter((s) => !pieces.some((q) => q.book.id === p.book.id && q.sheet.id === s.id)).length}
          />
        ))}
        <li className="grid min-h-16 place-items-center rounded-2xl border border-dashed border-input">
          <Button variant="outline" onClick={onAdd} disabled={!!busy || pieces.length >= MAX_PIECES}>
            <Plus aria-hidden="true" /> {busy || "Add files"}
          </Button>
        </li>
      </ul>
      {bare > 0 && <BareNote n={bare} />}
      <div className="flex flex-wrap items-start gap-4">
        <Main label="The new file">
          <Segmented<"long" | "tabs">
            label="What to make"
            className="w-full max-w-sm"
            value={mode}
            options={[
              { value: "long", label: "One long sheet" },
              { value: "tabs", label: "A sheet for each file" },
            ]}
            onChange={setMode}
          />
          {long ? <Columns job={job} label={label} onCols={(c) => onJob({ ...job, cols: c })} /> : <Hint>Each file becomes a sheet of its own, named after the file. All rows and columns stay, totals included.</Hint>}
        </Main>
        <Settings label="Settings">
          {long && (
            <Section title="Rows">
              <SwitchRow id="combine-from" label="Add a file name column" hint="So you can see where each row came from" checked={from} onChange={setFrom} />
              {all.totals > 0 && <SwitchRow id="combine-totals" label="Leave out total rows" hint={`${many(all.totals, "row")} found, so sums aren’t counted twice`} checked={totals} onChange={setTotals} />}
              {all.repeats > 0 && <SwitchRow id="combine-repeats" label="Leave out repeated rows" hint={`${many(all.repeats, "row")} in the same file, the same in every column`} checked={repeats} onChange={setRepeats} />}
            </Section>
          )}
          <section className="flex flex-col gap-3 border-t border-border px-5 py-4 first:border-t-0">
            <Sum title={long ? `${many(all.lines.length, "row")} from ${many(pieces.length, "file")}` : `${many(pieces.length, "sheet")} in one file`} line={long ? "with one row of headings" : "in the order above"} />
            {over && <Warn role="alert">Excel holds up to 1,048,576 rows on a sheet. Take out some files, or make a sheet for each file.</Warn>}
            <Button size="lg" disabled={saving || over || (long && !live.length)} onClick={() => void run()}>
              <Working on={saving}>
                <Download aria-hidden="true" />
              </Working>
              Download Excel file
            </Button>
            <Hint className="text-center">Number formats and dates stay. Formulas become their results.</Hint>
          </section>
        </Settings>
      </div>
      <section aria-label={long ? "The new sheet" : "The new file"} className="motion-enter flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-[15px] font-semibold">{long ? "The new sheet" : "The new file"}</h2>
        {long ? <LongPreview pieces={pieces} cols={live} rows={all.lines} from={from} label={label} /> : <TabPreview pieces={pieces} at={Math.min(tab, pieces.length - 1)} onAt={setTab} />}
      </section>
      {message}
    </>
  );
}

function FileCard({ piece: p, label, first, only, rest, onUp, onDrop, onSheet, onAll }: { piece: Piece; label: string; first: boolean; only: boolean; rest: number; onUp: () => void; onDrop: () => void; onSheet: (s: SheetTable) => void; onAll: () => void }) {
  const small = "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35";
  return (
    <li data-file={p.book.name} className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-card p-2.5">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent">
          <FileSpreadsheet className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" title={p.book.name}>
            {p.book.name}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {many(p.sheet.rows.length, "row")}, <HeadRow sheet={p.sheet} onSheet={onSheet} />
          </p>
        </div>
        <div className="-mr-1 flex shrink-0">
          <button type="button" className={small} aria-label={`Move ${label} up`} disabled={first} onClick={onUp}>
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
          <button type="button" className={small} aria-label={`Leave out ${label}`} disabled={only} onClick={onDrop}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {p.book.sheets.length > 1 && (
        <SelectMenu
          label={`Sheet from ${p.book.name}`}
          size="sm"
          value={p.sheet.id}
          items={sheetItems(p.book.sheets)}
          actions={rest > 0 ? [{ label: p.book.sheets.length === 2 ? "Use both sheets" : `Use all ${p.book.sheets.length} sheets`, onSelect: onAll }] : undefined}
          onChange={(id) => onSheet(p.book.sheets.find((s) => s.id === id)!)}
          className="w-full"
        />
      )}
    </li>
  );
}

/** Which column goes where: a row for each new column, and a menu for each file. */
function Columns({ job, label, onCols }: { job: Job; label: string[]; onCols: (c: OutCol[]) => void }) {
  const { pieces, cols } = job;
  const wait = cols.reduce((a, c) => a + pieces.filter((p) => c.guess[p.id]).length, 0);
  const left = useMemo(() => unused(cols, pieces), [cols, pieces]);
  const mix = useMemo(() => mixed(cols, pieces), [cols, pieces]);
  const th = "sticky top-0 z-[1] bg-card px-2 py-2.5 text-left text-xs font-semibold text-muted-foreground";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Hint className="min-w-0 flex-1 basis-56">
          {wait ? (
            <>
              <b className="text-foreground">{many(wait, "column")} had a different name.</b> Check that each one is in the right row.
            </>
          ) : (
            "Every column has its place."
          )}
        </Hint>
        {wait > 0 && (
          <Button variant="outline" onClick={() => onCols(cols.map((c) => ({ ...c, guess: {} })))}>
            <Check aria-hidden="true" /> They’re all right
          </Button>
        )}
      </div>
      <div tabIndex={0} role="region" aria-label="Which column goes where" className="max-h-[36rem] overflow-auto rounded-xl border border-border">
        <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className={th}>In the new sheet</th>
              {pieces.map((p, i) => (
                <th key={p.id} className={cn(th, "max-w-44 truncate")} title={label[i]}>
                  {label[i]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cols.map((c) => (
              <tr key={c.id}>
                <th scope="row" className="max-w-44 truncate border-t border-border px-2 py-1.5 text-left font-semibold" title={c.name}>
                  {c.name}
                </th>
                {pieces.map((p, i) => (
                  <td key={p.id} className="border-t border-border px-2 py-1.5">
                    <SelectMenu
                      label={`${c.name} from ${label[i]}`}
                      value={c.at[p.id] == null ? "" : String(c.at[p.id])}
                      items={[{ value: "", label: "Leave empty" }, ...p.sheet.cols.map((x) => ({ value: String(x.c), label: x.name }))]}
                      onChange={(v) => onCols(setColumn(cols, c.id, p.id, v === "" ? null : Number(v)))}
                      className={cn("w-36 justify-between", c.guess[p.id] && "border-amber-500", c.at[p.id] == null && "text-muted-foreground")}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {left.length > 0 && (
        <Warn>
          <p>
            <b>{many(left.length, "column")} won’t be in the new sheet.</b>
          </p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {left.slice(0, 8).map((u) => (
              <li key={`${u.piece.id}-${u.c}`} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {u.name} in {u.piece.book.name}
                <Button size="sm" variant="outline" onClick={() => onCols(ownColumn(cols, u.piece, u.c))}>
                  <Plus aria-hidden="true" /> Add it
                </Button>
              </li>
            ))}
            {left.length > 8 && <li>and {left.length - 8} more</li>}
          </ul>
        </Warn>
      )}
      {mix.length > 0 && (
        <Warn>
          {listOf(mix.slice(0, 3).map((m) => `${m.name} in ${m.file}`))} {mix.length === 1 ? `has ${m1(mix[0].kind)}` : "have dates or numbers"} saved as text, so {mix.length === 1 ? "it" : "they"} won’t sort or add up with the others. Clean up a sheet can fix that first.
        </Warn>
      )}
    </>
  );
}
const m1 = (k: "date" | "number") => (k === "date" ? "dates" : "numbers");

function LongPreview({ pieces, cols, rows, from, label }: { pieces: Piece[]; cols: OutCol[]; rows: ReturnType<typeof lines>["lines"]; from: boolean; label: string[] }) {
  const later = useDeferredValue(rows);
  const nums = useMemo(() => cols.map((c) => later.slice(0, 40).some(({ p, row }) => pieces[p] && c.at[pieces[p].id] != null && row.cells[c.at[pieces[p].id]]?.n != null)), [cols, later, pieces]);
  const grid = later.flatMap(({ p, row }, i) => {
    const piece = pieces[p];
    if (!piece) return [];
    return [{ key: i, n: i + 2, cells: [...(from ? [{ v: label[p], className: "text-muted-foreground" }] : []), ...cols.map((c) => { const x = c.at[piece.id] == null ? undefined : row.cells[c.at[piece.id]]; return { v: shown(x), num: x?.n != null }; })] }];
  });
  return <Grid label="The new sheet" heads={[...(from ? [{ name: "From file" }] : []), ...cols.map((c, i) => ({ name: c.name, num: nums[i] }))]} rows={grid} />;
}

function TabPreview({ pieces, at, onAt }: { pieces: Piece[]; at: number; onAt: (i: number) => void }) {
  const names = useMemo(() => sheetNames(tabNames(pieces)), [pieces]);
  const s = pieces[at].sheet;
  return (
    <>
      <Grid key={pieces[at].id} label={names[at]} heads={s.cols.map((c) => ({ name: c.name, num: s.rows.slice(0, 20).some((r) => r.cells[c.c]?.n != null) }))} rows={s.rows.map((r) => ({ key: r.r, n: r.r, cells: s.cols.map((c) => ({ v: shown(r.cells[c.c]), num: r.cells[c.c]?.n != null })) }))} />
      <div role="group" aria-label="Sheets in the new file" className="-mt-1 flex flex-wrap gap-1.5">
        {names.map((n, i) => (
          <button key={pieces[i].id} type="button" aria-pressed={i === at} onClick={() => onAt(i)} className="rounded-lg border border-border px-3 py-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground aria-pressed:border-foreground aria-pressed:text-foreground">
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
