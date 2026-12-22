"use client";

/** Compare two sheets: two versions go in, and every new, missing and edited row is shown. */
import { ArrowLeftRight, Copy, Download, FileSpreadsheet, RefreshCw } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { many, num } from "@/components/tool/data/match/parts";
import { Main, Settings, SwitchRow } from "@/components/tool/design/parts";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { downloadBlob } from "@/lib/image/process";
import { type Book, type SheetTable, shown } from "@/lib/match/table";
import { type Both, compare, count, guessKey, listFile, listName, listOfChanges, listText, markedFile, markedName, MAX_NOTES, pairColumns, type Pairing, type State } from "@/lib/office/compare";
import { xlsxBlob } from "@/lib/office/out";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { cantOpen, firstSheet, Grid, type GridRow, HeadRow, Hint, listOf, openBook, paint, ready, sheetItems, Start, useSay, Warn, Working } from "./parts";
import { compareSample } from "./samples";

interface Side {
  book: Book;
  sheet: SheetTable;
}

export function CompareSheets() {
  const [sides, setSides] = useState<Side[]>([]);
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  const add = useCallback(
    async (files: File[]) => {
      const said: string[] = [];
      const made: Side[] = [];
      const want = sides.length === 1 ? 1 : 2;
      // The file saved first is most likely the older version.
      const list = files.slice(0, want).sort((a, b) => a.lastModified - b.lastModified);
      if (files.length > want) said.push(`This tool compares two files, so only ${want === 1 ? "one" : "the first two"} of these ${want === 1 ? "is" : "are"} used.`);
      for (const f of list) {
        setBusy(`Opening ${f.name}…`);
        await paint();
        try {
          const book = await openBook(f);
          made.push({ book, sheet: firstSheet(book) });
        } catch (e) {
          said.push(cantOpen(f.name, e));
        }
      }
      setBusy("");
      setErrors(said);
      // Both versions can be sheets of one file.
      if (want === 2 && made.length === 1 && made[0].book.sheets.length > 1) {
        const [a, b] = made[0].book.sheets.filter((s) => !s.hidden).concat(made[0].book.sheets.filter((s) => s.hidden));
        setSides([{ book: made[0].book, sheet: a }, { book: made[0].book, sheet: b }]);
      } else if (made.length) setSides(want === 1 ? [...sides, ...made] : made);
    },
    [sides],
  );
  useHandoff(add);
  const close = () => {
    setSides([]);
    setErrors([]);
  };

  const notes = errors.map((t) => <ErrorNote key={t} text={t} />);
  if (sides.length < 2)
    return (
      <div className="flex flex-col gap-4">
        {notes}
        {sides[0] && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Card label="First file" side={sides[0]} onSheet={(sheet) => setSides([{ ...sides[0], sheet }])} />
            <Button variant="outline" onClick={close}>
              <RefreshCw aria-hidden="true" /> Change file
            </Button>
          </div>
        )}
        <Start
          multiple={!sides[0]}
          title={sides[0] ? "Now drop the other version" : "Drop two spreadsheets"}
          hint="The older one and the newer one, as Excel or CSV. They stay on your device."
          more="Both versions in one file? Open it, then pick the two sheets."
          busy={busy}
          onFiles={add}
          onSample={() => {
            const [a, b] = compareSample();
            setErrors([]);
            setSides([{ book: a, sheet: a.sheets[0] }, { book: b, sheet: b.sheets[0] }]);
          }}
        />
      </div>
    );
  const [a, b] = sides;
  const set = (i: number) => (sheet: SheetTable) => setSides(sides.map((s, k) => (k === i ? { ...s, sheet } : s)));
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {notes}
      <div className="flex flex-wrap items-center gap-2.5">
        <Card label="Before" side={a} onSheet={set(0)} />
        <Button variant="outline" className="size-11 shrink-0 px-0" aria-label="Swap before and after" title="Swap before and after" onClick={() => setSides([b, a])}>
          <ArrowLeftRight aria-hidden="true" />
        </Button>
        <Card label="After" side={b} onSheet={set(1)} />
        <Button variant="outline" onClick={close}>
          <RefreshCw aria-hidden="true" /> Change files
        </Button>
      </div>
      <Editor key={`${a.sheet.id}-${a.sheet.hi}|${b.sheet.id}-${b.sheet.hi}`} a={a} b={b} />
    </div>
  );
}

function Card({ label, side, onSheet }: { label: string; side: Side; onSheet: (s: SheetTable) => void }) {
  return (
    <div role="group" aria-label={label} className="motion-enter flex min-w-0 flex-1 basis-64 items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent">
        <FileSpreadsheet className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        <p className="truncate text-[15px] font-semibold" title={side.book.name}>
          {side.book.name}
        </p>
        <p className="truncate text-[13px] text-muted-foreground">
          {many(side.sheet.rows.length, "row")}, <HeadRow sheet={side.sheet} onSheet={onSheet} />
        </p>
      </div>
      {side.book.sheets.length > 1 && <SelectMenu label={`Sheet for ${label.toLowerCase()}`} size="sm" value={side.sheet.id} items={sheetItems(side.book.sheets)} onChange={(id) => onSheet(side.book.sheets.find((s) => s.id === id)!)} className="w-32" />}
    </div>
  );
}

const LABEL: Record<State, string> = { changed: "Changed", new: "New", gone: "Gone", same: "Same" };
const COLOUR: Record<State, string> = { changed: "", new: "text-success", gone: "text-destructive", same: "text-muted-foreground" };

function Editor({ a, b }: { a: Side; b: Side }) {
  const [x, y] = useMemo(() => [ready(a.sheet), ready(b.sheet)], [a.sheet, b.sheet]);
  const cols = useMemo(() => pairColumns(x, y), [x, y]);
  const guess = useMemo(() => guessKey(x, y, cols), [x, y, cols]);
  const [key, setKey] = useState(guess.key);
  const [off, setOff] = useState<Set<number>>(new Set());
  const [caps, setCaps] = useState(true);
  const [nums, setNums] = useState(true);
  const [show, setShow] = useState<"all" | State>("all");
  const [save, setSave] = useState<"mark" | "list">("mark");
  const [saving, setSaving] = useState(false);
  const [say, message] = useSay();

  const { rows, twice } = useMemo(() => compare(x, y, cols, { key, off, caps, nums }), [x, y, cols, key, off, caps, nums]);
  const n = useMemo(() => count(rows), [rows]);
  const both = cols.flatMap((c, i) => (c.a != null && c.b != null ? [i] : []));
  const all = n.changed + n.new + n.gone;
  const seen = rows.filter((r) => (show === "all" ? r.t !== "same" : r.t === show));
  const list = () => listOfChanges(rows, cols, key);
  const cells = rows.reduce((s, r) => s + r.d.length, 0);

  const run = async () => {
    setSaving(true);
    await paint();
    try {
      const mark = save === "mark";
      const name = mark ? markedName(b.book.name) : listName(b.book.name);
      downloadBlob(xlsxBlob(mark ? await markedFile({ book: a.book, sheet: x }, { book: b.book, sheet: y }, cols, rows) : await listFile(list(), cols, key)), name);
      say(`Saved ${name}.`);
    } catch (e) {
      console.error(e);
      say("The file couldn’t be made. Your device may be low on memory.");
    } finally {
      setSaving(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(listText(list(), cols, key));
      say("Copied. Paste it into Excel or an email.");
    } catch {
      say("Your browser didn’t allow copying. Download the list instead.");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-start gap-4">
        <Main label="How to compare">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Match rows by</span>
              <SelectMenu
                label="Match rows by"
                value={String(key)}
                items={[...both.map((i) => ({ value: String(i), label: cols[i].name })), { value: "-1", label: "Row number" }]}
                onChange={(v) => {
                  setKey(Number(v));
                  setShow("all");
                }}
                className="h-10 w-52"
              />
            </div>
            <Hint className="min-w-0 flex-1 basis-52">
              {key < 0
                ? "The first row is compared with the first row, and so on. One added row makes everything after it look changed."
                : `Rows are matched even if they moved.${key === guess.key && guess.unique ? " It was picked for you because every row has its own." : ""}`}
            </Hint>
          </div>
          {!both.length && <Warn role="alert">These two sheets have no headings in common, so there’s nothing to compare. Check the sheets and the heading rows above.</Warn>}
          {both.length > 0 && (
            <div className="flex flex-col gap-4 border-t border-border pt-4">
              <h2 className="text-[15px] font-semibold">What counts as a change</h2>
              <div role="group" aria-label="Columns to compare" className="flex flex-wrap gap-1.5">
                {both
                  .filter((i) => i !== key)
                  .map((i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={!off.has(i)}
                      onClick={() => setOff(off.has(i) ? new Set([...off].filter((k) => k !== i)) : new Set([...off, i]))}
                      className="max-w-60 truncate rounded-full border border-border px-3 py-1.5 text-[13px] text-muted-foreground hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
                    >
                      {cols[i].name}
                    </button>
                  ))}
              </div>
              <div className="grid gap-x-7 gap-y-4 sm:grid-cols-2">
                <SwitchRow id="compare-caps" label="Ignore capitals and spaces" hint="“Tissue” and “tissue ” are the same" checked={caps} onChange={setCaps} />
                <SwitchRow id="compare-nums" label="Compare numbers by value" hint="27.5 and 27.50 are the same" checked={nums} onChange={setNums} />
              </div>
            </div>
          )}
        </Main>
        <Settings label="Settings">
          <section className="flex flex-col gap-3 px-5 py-4">
            <h2 className="text-sm font-semibold">Save as</h2>
            <Segmented<"mark" | "list">
              label="Save as"
              value={save}
              options={[
                { value: "mark", label: "Marked copy" },
                { value: "list", label: "List of changes" },
              ]}
              onChange={setSave}
            />
            <Hint>{save === "mark" ? "The newer sheet with changed cells coloured, the old value in a note, and the missing rows on their own sheet." : "One line for each change, with the row, the column, before and after."}</Hint>
            {save === "mark" && cells > MAX_NOTES && <Hint>The first {num(MAX_NOTES)} changes get a note. The rest are only coloured, because Excel slows down with more.</Hint>}
            <Button size="lg" disabled={saving || !both.length} onClick={() => void run()}>
              <Working on={saving}>
                <Download aria-hidden="true" />
              </Working>
              Download Excel file
            </Button>
            <Button variant="outline" disabled={!all} onClick={() => void copy()}>
              <Copy aria-hidden="true" /> Copy the list
            </Button>
          </section>
        </Settings>
      </div>
      {both.length > 0 && (
        <section aria-label="The changes" className="motion-enter flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          {twice.length > 0 && (
            <Warn>
              <b>
                {twice[0].value} is in the {twice[0].side} sheet {twice[0].rows.length === 2 ? "twice" : `${twice[0].rows.length} times`}
              </b>
              , on rows {listOf(twice[0].rows.slice(0, 5).map(String))}. The first one is compared, and the {twice[0].rows.length === 2 ? "other counts" : "others count"} as {twice[0].side === "newer" ? "new" : "gone"}, unless the other sheet has it as often.
              {twice.length > 1 && ` ${many(twice.length - 1, "more value")} ${twice.length === 2 ? "repeats" : "repeat"} too.`}
            </Warn>
          )}
          <div role="group" aria-label="Which rows to show" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                ["all", "All changes", all],
                ["changed", "Changed", n.changed],
                ["new", "New", n.new],
                ["gone", "Gone", n.gone],
                ["same", "Same", n.same],
              ] as const
            ).map(([v, label, c]) => (
              <button key={v} type="button" aria-pressed={show === v} onClick={() => setShow(v)} className="rounded-xl border border-border px-3.5 py-2.5 text-left text-[13px] text-muted-foreground hover:border-input aria-pressed:border-foreground aria-pressed:text-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)] max-sm:first:col-span-2">
                <b className="block text-lg font-semibold tabular-nums text-foreground">{num(c)}</b>
                {label}
              </button>
            ))}
          </div>
          {seen.length ? <Changes key={`${show}-${key}`} rows={seen} cols={cols} /> : <p className="py-6 text-center text-sm text-muted-foreground">{show === "all" ? "Nothing changed between these two sheets." : "No rows here."}</p>}
        </section>
      )}
      {message}
    </>
  );
}

function Changes({ rows, cols }: { rows: Pairing[]; cols: Both[] }) {
  const nums = cols.map((c) => rows.slice(0, 40).some((r) => (c.b != null && r.b?.cells[c.b]?.n != null) || (c.a != null && r.a?.cells[c.a]?.n != null)));
  const grid = rows.map((r, i): GridRow => ({
    key: i,
    n: (r.b ?? r.a)!.r,
    className: r.t === "gone" ? "text-muted-foreground" : undefined,
    cells: [
      { v: LABEL[r.t], className: cn("text-[12.5px] font-semibold", COLOUR[r.t]) },
      ...cols.map((c, k) => {
        const [was, is] = [c.a == null ? "" : shown(r.a?.cells[c.a]), c.b == null ? "" : shown(r.b?.cells[c.b])];
        if (r.d.includes(k))
          return {
            num: nums[k],
            className: "bg-amber-500/25",
            title: `${was || "empty"} → ${is || "empty"}`,
            v: (
              <>
                <s className="mr-1.5 text-muted-foreground">{was || "empty"}</s>
                <b className="font-semibold">{is || "empty"}</b>
              </>
            ),
          };
        // A column that's only in the older sheet is empty in the newer one.
        return { num: nums[k], v: r.t === "gone" ? <s>{was}</s> : c.b == null ? <span className="text-muted-foreground">{was}</span> : is };
      }),
    ],
  }));
  return <Grid label="Rows that changed" heads={[{ name: <span className="sr-only">What happened</span> }, ...cols.map((c, i) => ({ name: c.name, num: nums[i], tag: c.a == null ? "New column" : c.b == null ? "Column gone" : undefined }))]} rows={grid} />;
}
