"use client";

/**
 * Remove personal details: a spreadsheet goes in, and a new one without names, contacts and ID numbers comes out.
 * Every column shows what it was and what it becomes, comments can be read word by word, and the new file is read
 * again before it's saved. Nothing leaves the browser, and nothing is kept.
 */
import { ArrowRight, CircleCheck, Download, FileCheck2, FileSpreadsheet, LoaderCircle, RefreshCw, Shuffle, TriangleAlert } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Main, Settings, SwitchRow } from "@/components/tool/design/parts";
import { many, num } from "@/components/tool/data/match/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { baseName, writeCsv } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { type Book, fromTables, readBook, saveBook, type SheetTable, XLSX_MIME } from "@/lib/match/table";
import { type Act, ACTS, actLabel, type ByHand, changeList, type Column, type DateOrder, DIRECT, findLeaks, groupPeople, guessWho, ideas, type Kind, KINDS, keyTable, makeFinder, maker, makeTable, mixCols, type People, type Plan, riskOf, splitWords, spot, standOut, startPlan, textAt, wordKey } from "@/lib/research/personal";
import { SheetError } from "@/lib/sheet/xlsx";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { SAMPLE_NAME, sampleRows } from "./personal-sample";

const ACCEPT = [".xlsx", ".xlsm", ".csv", ".tsv"];
type View = "cols" | "text" | "table";
type FileType = "csv" | "xlsx";
const PAGE = 50;

const listOf = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const paint = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok)));

/** Numbers go into Excel as numbers, but long ones stay as text, or Excel would show 9.5E+11. */
async function excel(headers: string[], rows: string[][]): Promise<Blob> {
  const book = fromTables("new.xlsx", [["Data", [headers, ...rows]]]);
  for (const s of book.sheets) for (const r of s.all) for (const c of r.cells) if (c?.n != null && c.t.length > 11) c.n = null;
  return new Blob([(await saveBook(book, book.sheets[0], [], [])) as BlobPart], { type: XLSX_MIME });
}

export function RemovePersonalDetails() {
  const [book, setBook] = useState<Book | null>(null);
  const [sheetId, setSheetId] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const open = useCallback(async ([file, more]: File[]) => {
    if (!file) return;
    setError("");
    setBusy(`Opening ${file.name}…`);
    await paint();
    try {
      const b = await readBook(file, navigator.language);
      b.sheets = b.sheets.filter((s) => s.rows.length);
      if (!b.sheets.length) throw new SheetError("it has headings but no rows");
      // The original isn't needed again: the new file is always made from nothing.
      b.bytes = null;
      setBook(b);
      setSheetId(b.sheets[0].id);
      if (more) setError("This tool takes one file at a time, so only the first one is open.");
    } catch (e) {
      setError(`${file.name} can’t be opened: ${e instanceof SheetError ? e.message : "it doesn’t open as a spreadsheet"}.`);
    } finally {
      setBusy("");
    }
  }, []);
  useHandoff(open);

  const sheet = book?.sheets.find((s) => s.id === sheetId);
  if (!book || !sheet)
    return (
      <div className="flex flex-col gap-4">
        <ErrorNote text={error} />
        <Dropzone accept={ACCEPT} multiple={false} onFiles={open} title="Drop a spreadsheet with personal details" noun={["a file", "files"]} hint="Excel (.xlsx) or CSV, up to 50 MB. It stays on your device." />
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => {
              setError("");
              const b = fromTables(SAMPLE_NAME, [["sleep-study", sampleRows()]]);
              setBook(b);
              setSheetId(b.sheets[0].id);
            }}
          >
            Try the sample
          </Button>
        </div>
        <p role="status" className="text-center text-sm text-muted-foreground">
          {busy}
        </p>
      </div>
    );
  return <Editor key={sheet.id} book={book} sheet={sheet} error={error} onSheet={setSheetId} onFiles={open} onClose={() => (setBook(null), setError(""))} />;
}

function Editor({ book, sheet, error, onSheet, onFiles, onClose }: { book: Book; sheet: SheetTable; error: string; onSheet: (id: string) => void; onFiles: (f: File[]) => void; onClose: () => void }) {
  const [plan, setPlan] = useState<Plan>(() => startPlan(sheet));
  const [people, setPeople] = useState<People>(() => groupPeople(sheet, plan));
  const [byHand, setByHand] = useState<ByHand>(new Map());
  const [extra, setExtra] = useState<string[]>([]);
  const [view, setView] = useState<View>("cols");
  const [type, setType] = useState<FileType>(/\.(csv|tsv|txt)$/i.test(book.name) ? "csv" : "xlsx");
  const [withKey, setWithKey] = useState(true);
  const [msg, setMsg] = useState<{ text: string; action?: { label: string; run: () => void } } | null>(null);
  const [saving, setSaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.action ? 9000 : 5000);
    return () => clearTimeout(t);
  }, [msg]);

  const patch = (c: number, p: Partial<Column>) => setPlan((was) => ({ ...was, cols: was.cols.map((x) => (x.c === c ? { ...x, ...p } : x)) }));
  const setWho = (next: Plan) => {
    setPlan(next);
    setPeople(groupPeople(sheet, next));
  };
  const setKind = (x: Column, kind: Kind) => {
    const cols = plan.cols.map((y) => (y.c === x.c ? { ...y, kind, act: ACTS[kind][0][0] } : y));
    // The column that tells people apart may be a better one now.
    const was = guessWho(sheet, plan.cols);
    const who = plan.who === was || !cols.some((y) => y.c === plan.who) ? guessWho(sheet, cols) : plan.who;
    setWho({ ...plan, cols, who });
  };

  const finder = useMemo(() => makeFinder(sheet, plan.cols, extra), [sheet, plan.cols, extra]);
  const make = useMemo(() => maker(sheet, plan, people, finder, byHand), [sheet, plan, people, finder, byHand]);

  // The checks read the whole file, so on a long one they follow a moment later.
  const later = useDeferredValue(make);
  const made = useMemo(() => makeTable(sheet, plan, later), [sheet, plan, later]);
  const alone = useMemo(() => standOut(sheet, plan, people, later), [sheet, plan, people, later]);
  const better = useMemo(() => (alone ? ideas(sheet, plan, people, later, alone) : []), [sheet, plan, people, later, alone]);
  const leaks = useMemo(() => findLeaks(sheet, plan, made, finder), [sheet, plan, made, finder]);
  const waiting = later !== make;

  const coded = plan.cols.some((x) => x.act === "code");
  const personCoded = plan.cols.some((x) => x.act === "code" && !make.series.has(x.c));
  const texts = plan.cols.filter((x) => x.act === "cover");
  const stem = baseName(book.name) || "data";

  const save = async () => {
    setSaving(true);
    await paint();
    try {
      const out = makeTable(sheet, plan, make);
      const put = async (headers: string[], rows: string[][], name: string) => downloadBlob(type === "csv" ? new Blob([writeCsv({ headers, rows }, { bom: true })], { type: "text/csv;charset=utf-8" }) : await excel(headers, rows), `${name}.${type}`);
      await put(out.headers, out.rows, `${stem}-shared`);
      if (coded && withKey) {
        const key = keyTable(sheet, plan, people, make);
        await put(key.headers, key.rows, `${stem}-key-private`);
      }
      setMsg({ text: coded && withKey ? `Saved ${stem}-shared.${type} and the key file. Share only the first one.` : `Saved ${stem}-shared.${type}.` });
    } catch (e) {
      console.error(e);
      setMsg({ text: "The file couldn’t be saved. Try again, or save it as CSV." });
    } finally {
      setSaving(false);
    }
  };
  const report = () => {
    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    downloadBlob(new Blob([`\ufeff${changeList(sheet, plan, makeTable(sheet, plan, make), people, make, standOut(sheet, plan, people, make), today)}`], { type: "text/plain;charset=utf-8" }), `${stem}-changes.txt`);
    setMsg({ text: `Saved ${stem}-changes.txt.` });
  };
  const fix = (x: Column, act: Act) => {
    patch(x.c, { act });
    setView("cols");
    setMsg({ text: `${x.name}: ${lower(actLabel(x.kind, act))}.` });
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-col="${x.c}"] [data-act] button`)?.focus({ preventScroll: true }));
  };

  return (
    <div ref={root} className="flex min-w-0 flex-col gap-4">
      <ErrorNote text={error} />
      <div
        className="motion-enter flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 pr-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFiles([...e.dataTransfer.files]);
        }}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent">
          <FileSpreadsheet className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-[15px] font-semibold">{book.name}</p>
          <p className="text-[13px] text-muted-foreground">
            {many(sheet.rows.length, "row")} · {many(plan.cols.length, "column")}
            {book.name === SAMPLE_NAME && " · sample, every person is invented"}
          </p>
        </div>
        {book.sheets.length > 1 && <SelectMenu label="Sheet" value={sheet.id} items={book.sheets.map((s) => ({ value: s.id, label: s.name, meta: many(s.rows.length, "row") }))} onChange={onSheet} className="w-44" />}
        <Button variant="outline" onClick={onClose}>
          <RefreshCw aria-hidden="true" /> Change file
        </Button>
      </div>
      {book.sheets.length > 1 && <p className="-mt-1 px-1 text-[13px] text-muted-foreground">Only this sheet goes into the new file. The other {book.sheets.length === 2 ? "sheet is" : "sheets are"} left out.</p>}

      <div className="flex flex-wrap items-start gap-4">
        <Main label="Your file">
          <Segmented<View>
            label="View"
            className="w-full max-w-md"
            value={view}
            options={[
              { value: "cols", label: "Columns" },
              { value: "text", label: "Comments" },
              { value: "table", label: "New file" },
            ]}
            onChange={setView}
          />
          {view === "cols" && (
            <ul>
              {plan.cols.map((x) => (
                <ColumnRow
                  key={x.c}
                  x={x}
                  sheet={sheet}
                  cell={make.cell}
                  lost={made.lost.get(x.c) ?? 0}
                  words={x.act === "cover" && !waiting ? sheet.rows.reduce((n, _, i) => n + make.covered(i, x).length, 0) : null}
                  onKind={(k) => setKind(x, k)}
                  onAct={(act) => patch(x.c, { act })}
                  onOrder={(order) => patch(x.c, { order })}
                  onRead={() => {
                    setView("text");
                    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>("[data-word]")?.focus({ preventScroll: true }));
                  }}
                />
              ))}
            </ul>
          )}
          {view === "text" && (
            <Comments
              sheet={sheet}
              cols={texts}
              covered={make.covered}
              onWord={(x, row, i) => {
                const now = make.covered(row, x);
                const on = now.includes(i);
                const word = splitWords(textAt(sheet.rows[row], x.c))[i];
                setByHand(new Map(byHand).set(spot(x.c, row), on ? now.filter((n) => n !== i) : [...now, i].sort((a, b) => a - b)));
                const key = wordKey(word);
                if (!on && key.length > 1 && !extra.includes(key)) setMsg({ text: `Covered “${word.replace(/[.,!?;:]+$/, "")}”.`, action: { label: "Cover it everywhere", run: () => (setExtra([...extra, key]), setMsg({ text: "Covered in every comment." })) } });
              }}
            />
          )}
          {view === "table" && <NewFile made={made} plan={plan} />}
        </Main>

        <Settings label="Settings">
          <Section title="Can someone still be found?">
            <Found alone={alone} total={people.count} plan={plan} ideas={better} onFix={fix} />
            {leaks.length > 0 && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-[13.5px] leading-relaxed">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <div>
                  <p className="font-medium">
                    {leaks.length >= 200 ? "200 or more" : num(leaks.length)} {leaks.length === 1 ? "cell" : "cells"} in the new file still {leaks.length === 1 ? "has" : "have"} something from your file
                  </p>
                  <ul className="mt-1 text-muted-foreground">
                    {leaks.slice(0, 4).map((l) => (
                      <li key={`${l.row}-${l.col}`}>
                        Row {sheet.rows[l.row].r}, {l.col}: {l.what}
                      </li>
                    ))}
                    {leaks.length > 4 && <li>and {num(leaks.length - 4)} more</li>}
                  </ul>
                </div>
              </div>
            )}
          </Section>
          {(coded || plan.cols.some((x) => x.act === "shift")) && (
            <Section title="Codes">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Tell people apart by</span>
                <SelectMenu
                  label="Tell people apart by"
                  value={plan.who == null ? "" : String(plan.who)}
                  items={[...plan.cols.filter((x) => x.kind !== "text").map((x) => ({ value: String(x.c), label: x.name })), { value: "", label: "Every row is someone else" }]}
                  onChange={(v) => setWho({ ...plan, who: v === "" ? null : Number(v) })}
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {many(people.count, "person", "people")} in {many(sheet.rows.length, "row")}. The same person keeps one code in every row.
                </p>
              </div>
              {personCoded && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pd-prefix">Codes start with</Label>
                  <Input id="pd-prefix" value={plan.prefix} maxLength={8} autoComplete="off" spellCheck={false} onChange={(e) => setPlan({ ...plan, prefix: e.target.value })} />
                </div>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setPeople(groupPeople(sheet, plan));
                  setMsg({ text: "Everyone has a new code. Old key files no longer fit." });
                }}
              >
                <Shuffle aria-hidden="true" /> Give out new codes
              </Button>
              {coded && <SwitchRow id="pd-key" label="Save a key file" hint="A second file that says who each code is. Keep it somewhere else." checked={withKey} onChange={setWithKey} />}
            </Section>
          )}
          <Section title="Save as">
            <Segmented<FileType>
              label="Save as"
              value={type}
              options={[
                { value: "csv", label: "CSV" },
                { value: "xlsx", label: "Excel" },
              ]}
              onChange={setType}
            />
            <Button size="lg" disabled={saving || !made.headers.length} onClick={() => void save()}>
              {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} {coded && withKey ? "Download both files" : "Download the new file"}
            </Button>
            <Button variant="outline" onClick={report}>
              <FileCheck2 aria-hidden="true" /> List of what changed
            </Button>
            <p className="text-center text-xs leading-relaxed text-muted-foreground">Your own file isn’t changed. Read the new one before you share it.</p>
          </Section>
        </Settings>
      </div>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
        {msg && (
          <div className="motion-enter pointer-events-auto flex items-center gap-4 rounded-xl bg-foreground px-4 py-3 text-sm text-background shadow-lg">
            <span>{msg.text}</span>
            {msg.action && (
              <button type="button" className="shrink-0 font-semibold underline underline-offset-4" onClick={msg.action.run}>
                {msg.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ColumnRow({ x, sheet, cell, lost, words, onKind, onAct, onOrder, onRead }: { x: Column; sheet: SheetTable; cell: (row: number, x: Column) => { t: string; lost: boolean }; lost: number; words: number | null; onKind: (k: Kind) => void; onAct: (a: Act) => void; onOrder: (o: DateOrder) => void; onRead: () => void }) {
  // An example with something in it. For comments, one where something was covered.
  const at = useMemo(() => {
    let first = -1;
    for (let i = 0; i < Math.min(sheet.rows.length, 500); i++) {
      if (!textAt(sheet.rows[i], x.c).trim()) continue;
      if (first < 0) first = i;
      if (x.act !== "cover" || cell(i, x).t !== textAt(sheet.rows[i], x.c).trim()) return i;
    }
    return first;
  }, [sheet, x, cell]);
  const long = x.kind === "text";
  const direct = DIRECT.includes(x.kind);
  const risky = x.act === "keep" && (direct || x.kind === "text");
  const out = at < 0 ? null : cell(at, x);
  return (
    <li data-col={x.c} className="grid items-center gap-x-4 gap-y-2.5 border-t border-border py-3.5 first:border-t-0 first:pt-0 md:grid-cols-[minmax(0,170px)_minmax(0,1fr)_190px]">
      <div className="min-w-0">
        <p className="truncate text-[14.5px] font-semibold" title={x.name}>
          {x.name}
        </p>
        <SelectMenu<Kind> label={`What ${x.name} holds`} size="sm" value={x.kind} items={KINDS.map((k) => ({ value: k.value, label: k.label, meta: k.risk }))} text={riskOf(x.kind)} onChange={onKind} className="-ml-2 h-7 w-auto max-w-full border-0 bg-transparent px-2 text-[13px] text-muted-foreground shadow-none hover:bg-muted" />
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_14px_minmax(0,1fr)] items-center gap-2.5 text-sm leading-snug wrap-anywhere">
        <span className={cn("text-muted-foreground", long ? "line-clamp-4" : "truncate")}>{at < 0 ? "Empty" : textAt(sheet.rows[at], x.c)}</span>
        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
        <span className={cn(long && "line-clamp-4")}>
          {x.act === "drop" ? <span className="text-muted-foreground">Removed</span> : x.act === "keep" ? <span className="text-muted-foreground">No change</span> : out?.lost ? <span className="text-muted-foreground">Left blank</span> : <b className="font-semibold">{out?.t || "—"}</b>}
        </span>
      </div>
      <div data-act="" className="flex min-w-0 flex-col items-start gap-1.5">
        <SelectMenu<Act> label={`What to do with ${x.name}`} value={x.act} items={ACTS[x.kind].map(([value, label]) => ({ value, label }))} onChange={onAct} className={cn("w-full", risky && "border-amber-500")} />
        {words != null && (
          <button type="button" onClick={onRead} className="rounded-sm text-[13.5px] font-medium underline decoration-input underline-offset-4 hover:decoration-current">
            Read all, {many(words, "word")} covered
          </button>
        )}
      </div>
      {(lost > 0 || (x.unsure && ["year", "ten", "month", "shift"].includes(x.act))) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted-foreground md:col-span-3">
          {lost > 0 && (
            <span className="flex items-center gap-1.5 text-foreground">
              <TriangleAlert className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              {many(lost, "value")} couldn’t be read, so {lost === 1 ? "it’s" : "they’re"} blank in the new file.
            </span>
          )}
          {x.unsure && (
            <>
              <span>In dates like 3/4/2026, what comes first?</span>
              <Segmented<DateOrder>
                label={`What comes first in ${x.name}`}
                className="w-40"
                value={x.order}
                options={[
                  { value: "dmy", label: "Day" },
                  { value: "mdy", label: "Month" },
                ]}
                onChange={onOrder}
              />
            </>
          )}
        </div>
      )}
    </li>
  );
}

function Comments({ sheet, cols, covered, onWord }: { sheet: SheetTable; cols: Column[]; covered: (row: number, x: Column) => number[]; onWord: (x: Column, row: number, word: number) => void }) {
  const [c, setC] = useState(cols[0]?.c);
  const [show, setShow] = useState<"all" | "some" | "none">("all");
  const [page, setPage] = useState(0);
  const x = cols.find((y) => y.c === c) ?? cols[0];
  const rows = useMemo(() => {
    if (!x) return [];
    return sheet.rows.map((r, i) => i).filter((i) => {
      if (!textAt(sheet.rows[i], x.c).trim()) return false;
      return show === "all" || (covered(i, x).length > 0) === (show === "some");
    });
    // A row stays in the list while its words are pressed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, x?.c, show]);
  if (!x) return <p className="py-10 text-center text-sm text-muted-foreground">No column is set to “Cover what’s found”. Choose Comments under a column’s name to read it here.</p>;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-muted-foreground">Emails, phone numbers, ID numbers and the names from your name columns are covered for you. Other names can be missed, so read each comment. Press a word to cover it or show it again.</p>
      <div className="flex flex-wrap items-center gap-3">
        {cols.length > 1 && <SelectMenu label="Column" value={String(x.c)} items={cols.map((y) => ({ value: String(y.c), label: y.name }))} onChange={(v) => (setC(Number(v)), setPage(0))} className="w-48" />}
        <Segmented
          label="Which comments"
          className="w-full max-w-sm"
          value={show}
          options={[
            { value: "all", label: "All" },
            { value: "some", label: "Some covered" },
            { value: "none", label: "None covered" },
          ]}
          onChange={(v) => (setShow(v), setPage(0))}
        />
      </div>
      {rows.length ? (
        <ol>
          {rows.slice(at * PAGE, (at + 1) * PAGE).map((i) => {
            const on = new Set(covered(i, x));
            return (
              <li key={i} className="grid grid-cols-[36px_minmax(0,1fr)] gap-2 border-t border-border py-2.5 first:border-t-0">
                <span className="font-mono text-[13px] leading-8 text-muted-foreground" title={`Row ${sheet.rows[i].r}`}>
                  {sheet.rows[i].r}
                </span>
                <p dir="auto" className="leading-8 wrap-anywhere">
                  {splitWords(textAt(sheet.rows[i], x.c)).map((w, n) => (
                    <button key={n} type="button" data-word="" aria-pressed={on.has(n)} aria-label={on.has(n) ? `${w}, covered` : w} onClick={() => onWord(x, i, n)} className="mr-0.5 rounded-[5px] px-1 py-0.5 text-left text-[15px] leading-snug hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:line-through">
                      {w}
                    </button>
                  ))}
                </p>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">No comments like that.</p>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <Button variant="outline" size="sm" disabled={!at} onClick={() => setPage(at - 1)}>
            Previous
          </Button>
          <span role="status">
            {num(at * PAGE + 1)} to {num(Math.min(rows.length, (at + 1) * PAGE))} of {num(rows.length)}
          </span>
          <Button variant="outline" size="sm" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

function NewFile({ made, plan }: { made: { headers: string[]; rows: string[][] }; plan: Plan }) {
  const cols = plan.cols.filter((x) => x.act !== "drop");
  const gone = plan.cols.filter((x) => x.act === "drop").map((x) => x.name);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div tabIndex={0} role="region" aria-label="The new file" className="max-h-[640px] overflow-auto rounded-xl border border-border">
        <table className="min-w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              {cols.map((x) => (
                <th key={x.c} className="sticky top-0 whitespace-nowrap border-b border-border bg-surface px-3 py-2.5 text-left font-semibold">
                  {x.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {made.rows.slice(0, 200).map((r, i) => (
              <tr key={i} className="group">
                {r.map((t, n) => (
                  <td key={n} className={cn("border-b border-border px-3 py-2 align-top group-last:border-b-0", cols[n].kind === "text" ? "min-w-64" : "whitespace-nowrap", cols[n].act !== "keep" && "bg-muted/60")}>
                    {t}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        {made.rows.length > 200 && `The first 200 of ${num(made.rows.length)} rows. `}
        {gone.length > 0 && `Not in the new file: ${listOf(gone)}. `}
        Shaded columns are changed.
      </p>
    </div>
  );
}

function Found({ alone, total, plan, ideas, onFix }: { alone: number; total: number; plan: Plan; ideas: { col: Column; act: Act; leaves: number }[]; onFix: (x: Column, a: Act) => void }) {
  const stay = mixCols(plan).map((x) => lower(x.name));
  const kept = plan.cols.filter((x) => DIRECT.includes(x.kind) && x.act === "keep").map((x) => x.name);
  const unsure = plan.cols.filter((x) => (x.kind === "other" || x.kind === "number") && x.act === "keep").map((x) => x.name);
  return (
    <>
      {alone > 0 ? (
        <div>
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {num(alone)} of {num(total)}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {alone === 1 ? "person has" : "people have"} a mix of {listOf(stay)} that nobody else has.
          </p>
        </div>
      ) : (
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <CircleCheck className="size-[18px]" aria-hidden="true" /> Nobody stands out
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{stay.length ? `At least two people share each mix of ${listOf(stay)}.` : "No details that narrow down who someone is are left to compare."}</p>
        </div>
      )}
      {kept.length > 0 && (
        <p className="flex items-start gap-2 text-sm leading-relaxed">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          {listOf(kept)} still {kept.length > 1 ? "point" : "points"} straight at a person.
        </p>
      )}
      {ideas.length > 0 && (
        <div className="grid gap-2">
          {ideas.map((i) => (
            <button key={`${i.col.c}-${i.act}`} type="button" onClick={() => onFix(i.col, i.act)} className="rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-muted">
              <b className="block text-sm font-medium">
                {i.col.name}: {lower(actLabel(i.col.kind, i.act))}
              </b>
              <span className="text-[13px] text-muted-foreground">{i.leaves ? `Leaves ${num(i.leaves)}` : "Nobody stands out"}</span>
            </button>
          ))}
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {alone > 0 && "Someone who knows these details about a person could find their row. "}
        {unsure.length > 0 && `Not counted: ${listOf(unsure.slice(0, 4))}${unsure.length > 4 ? ` and ${unsure.length - 4} more` : ""}. Check ${unsure.length > 1 ? "those" : "that one"} yourself.`}
      </p>
    </>
  );
}
