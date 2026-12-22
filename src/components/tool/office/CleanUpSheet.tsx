"use client";

/** Clean up a sheet: every problem is found and shown first, with a switch for each kind. */
import { ArrowRight, Check, CircleCheck, Download, List } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useDeferredValue, useEffect, useMemo, useState } from "react";
import { many, TextButton } from "@/components/tool/data/match/parts";
import { Main, Settings } from "@/components/tool/design/parts";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import { type Book, type Cell, type SheetTable, shown } from "@/lib/match/table";
import { type Change, changeList, changesName, clean, type Cleaned, cleanCsv, cleanExcel, cleanName, type DateLook, FIXES, type FixId, formatFor, isCsv, lookFor, type Options, orderFor, type Saved, startOn, study } from "@/lib/office/clean";
import { MAX_ROWS, xlsxBlob } from "@/lib/office/out";
import { type Guard, rowGuard } from "@/lib/office/rows";
import { type DateOrder, serialOf } from "@/lib/office/values";
import { formatNumber } from "@/lib/sheet/numfmt";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { FileBar, Grid, type GridCell, Hint, listOf, paint, Start, Sum, Tag, useSay, useSheetFile, Warn, Working } from "./parts";
import { cleanSample } from "./samples";

const XLSM = "application/vnd.ms-excel.sheet.macroEnabled.12";
const PART = 100;

export function CleanUpSheet() {
  const f = useSheetFile(false);
  useHandoff(f.add);
  if (!f.open) return <Start title="Drop a messy spreadsheet" hint="Excel or CSV, up to 50 MB. It stays on your device." busy={f.busy} error={f.error} onFiles={f.add} onSample={() => f.sample(cleanSample())} />;
  const { book, sheet, sample } = f.open;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ErrorNote text={f.error} />
      <FileBar book={book} sheet={sheet} sample={sample} onSheet={f.setSheet} onFiles={f.add} onClose={f.close} />
      <Checked key={`${sheet.id}-${sheet.hi}`} book={book} sheet={sheet} />
    </div>
  );
}

/** Some sheets have things that rows can't be taken out around. That's looked up first. */
function Checked({ book, sheet }: { book: Book; sheet: SheetTable }) {
  const [guard, setGuard] = useState<Guard | null>(book.bytes ? null : { why: null, tables: [] });
  useEffect(() => {
    let on = true;
    if (book.bytes) void rowGuard(book.bytes, sheet).then((g) => on && setGuard(g));
    return () => {
      on = false;
    };
  }, [book, sheet]);
  return guard ? (
    <Editor book={book} sheet={sheet} guard={guard} />
  ) : (
    <p role="status" className="py-8 text-center text-sm text-muted-foreground">
      Looking for problems…
    </p>
  );
}

function Editor({ book, sheet, guard }: { book: Book; sheet: SheetTable; guard: Guard }) {
  const csv = isCsv(book);
  const found = useMemo(() => study(book, sheet), [book, sheet]);
  const [o, setO] = useState<Options>(() => ({ on: startOn(), order: null, look: null, fill: null }));
  const later = useDeferredValue(o);
  const x = useMemo(() => clean(sheet, found, guard, later), [sheet, found, guard, later]);
  const [view, setView] = useState<"fixes" | "sheet">("fixes");
  const [open, setOpen] = useState<FixId | null>(null);
  const [as, setAs] = useState<"csv" | "xlsx">(csv ? "csv" : "xlsx");
  const [busy, setBusy] = useState<"" | "file" | "list">("");
  /** A finished file that's waiting for a yes, because a formula would break. */
  const [held, setHeld] = useState<Saved | null>(null);
  const [say, message] = useSay();
  const set = (p: Partial<Options>) => {
    setO({ ...o, ...p });
    setHeld(null);
  };

  const list = FIXES.filter((f) => x.by[f.id].length);
  const rows = x.lines.length;
  const bare = useMemo(() => sheet.rows.some((r) => r.cells.some((c) => c?.bare)), [sheet]);

  if (!list.length)
    return (
      <section className="motion-enter flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-5 py-10 text-center">
        <span className="grid size-13 place-items-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
          <CircleCheck className="size-6.5" aria-hidden="true" />
        </span>
        <h2 className="text-lg font-semibold">Nothing to fix here</h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{FIXES.length} things were checked, and this sheet is tidy. There’s no need to download it again.</p>
        <ul className="mt-2 grid gap-x-8 gap-y-2 text-left text-sm sm:grid-cols-2">
          {FIXES.map((f) => (
            <li key={f.id} className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" /> {f.name}
            </li>
          ))}
        </ul>
        {guard.why && <Hint className="mt-2 max-w-md">Repeated and empty rows weren’t looked for, because this sheet has {guard.why}.</Hint>}
      </section>
    );

  const name = cleanName(book.name, as === "csv");
  const give = (bytes: Uint8Array) => {
    downloadBlob(/\.xlsm$/i.test(name) ? new Blob([bytes as BlobPart], { type: XLSM }) : xlsxBlob(bytes), name);
    say(`Saved ${name}.`);
  };
  const run = async (what: "file" | "list") => {
    setBusy(what);
    setHeld(null);
    await paint();
    try {
      if (what === "list") {
        downloadBlob(xlsxBlob(await changeList(sheet, x, later.on)), changesName(book.name));
        say(`Saved ${changesName(book.name)}.`);
      } else if (as === "csv") {
        downloadBlob(new Blob([cleanCsv(book, sheet, x)], { type: "text/csv;charset=utf-8" }), name);
        say(`Saved ${name}.`);
      } else {
        const saved = await cleanExcel(book, sheet, x, navigator.language);
        if (saved.lost || saved.loose) setHeld(saved);
        else give(saved.bytes);
      }
    } catch (e) {
      console.error(e);
      say("The file couldn’t be made. Your device may be low on memory.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex flex-wrap items-start gap-4">
      <Main label="What to fix">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented<"fixes" | "sheet">
            label="Show"
            className="w-56"
            value={view}
            options={[
              { value: "fixes", label: "Fixes" },
              { value: "sheet", label: "The sheet" },
            ]}
            onChange={setView}
          />
          <Hint>{view === "fixes" ? `${many(list.length, "kind")} of problem found` : "Changed cells are marked. Crossed-out rows are removed."}</Hint>
        </div>
        {view === "fixes" ? (
          <ul className="-my-1">
            {list.map((f) => (
              <Fix key={f.id} id={f.id} name={f.name} hint={f.id === "fl" ? `Copies ${sheet.cols.find((c) => c.c === (o.fill ?? found.fills[0]))?.name ?? "the value"} down to the empty rows below it` : f.hint} on={o.on[f.id]} list={x.by[f.id]} csv={csv} open={open === f.id} onOpen={() => setOpen(open === f.id ? null : f.id)} onSwitch={(v) => set({ on: { ...o.on, [f.id]: v } })}>
                {f.id === "dt" && <DateAsk dates={[...found.dates.values()]} o={o} set={set} />}
                {f.id === "fl" && found.fills.length > 1 && (
                  <SelectMenu label="Column to fill down" value={String(o.fill ?? found.fills[0])} items={found.fills.map((c) => ({ value: String(c), label: sheet.cols.find((y) => y.c === c)?.name ?? "" }))} onChange={(v) => set({ fill: Number(v) })} className="mt-3 h-10 w-full sm:w-64" />
                )}
              </Fix>
            ))}
          </ul>
        ) : (
          <After sheet={sheet} x={x} csv={csv} />
        )}
        {guard.why && <Hint>Repeated and empty rows aren’t looked for, because this sheet has {guard.why}. Taking a row out could break it.</Hint>}
        {bare && <Hint>Some formulas here have no result saved, so their rows aren’t checked for repeats. Open the file in Excel, save it, and try again.</Hint>}
      </Main>
      <Settings label="Save">
        <section className="flex flex-col gap-3 px-5 py-4">
          <Sum title={`${many(x.cells, "cell")} fixed`} line={x.gone.length ? `${many(x.gone.length, "row")} removed, ${(rows - x.gone.length).toLocaleString("en-GB")} left` : `${many(rows, "row")}, none removed`} />
          {csv && (
            <Segmented<"csv" | "xlsx">
              label="Save as"
              value={as}
              options={[
                { value: "csv", label: "CSV" },
                { value: "xlsx", label: "Excel" },
              ]}
              onChange={setAs}
            />
          )}
          {held ? (
            <Warn role="alert">
              <p>
                {held.lost > 0 ? (
                  <>
                    <b>
                      {many(held.lost, "formula")} {held.lost === 1 ? "uses" : "use"} a row that would be removed.
                    </b>{" "}
                    {held.lost === 1 ? "It" : "They"} would show #REF! in the new file.
                  </>
                ) : (
                  <>
                    <b>
                      {many(held.loose, "formula")} {held.loose === 1 ? "finds its" : "find their"} cells with INDIRECT or OFFSET.
                    </b>{" "}
                    With rows gone, {held.loose === 1 ? "it" : "they"} may point to the wrong ones.
                  </>
                )}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => set({ on: { ...o.on, rp: false, em: false } })}>
                  Keep all rows
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    give(held.bytes);
                    setHeld(null);
                  }}
                >
                  Download anyway
                </Button>
              </div>
            </Warn>
          ) : null}
          <Button size="lg" disabled={!!busy || !!held || later !== o || !(x.cells + x.gone.length) || (as === "xlsx" && rows >= MAX_ROWS)} onClick={() => void run("file")}>
            <Working on={busy === "file"}>
              <Download aria-hidden="true" />
            </Working>
            Download clean copy
          </Button>
          <Button variant="outline" disabled={!!busy || later !== o || !(x.cells + x.gone.length)} onClick={() => void run("list")}>
            <Working on={busy === "list"}>
              <List aria-hidden="true" />
            </Working>
            Download list of changes
          </Button>
          <Hint>{csv ? "Your own file isn’t changed. An Excel copy gets real numbers and dates." : "Colours, widths and your other sheets stay as they are. If removing a row could upset a formula, you’re warned first."}</Hint>
        </section>
        <section className="border-t border-border px-5 py-4">
          <Hint>
            <b className="text-foreground">One name spelled several ways?</b>{" "}
            <Link href="/match-data" className="font-medium text-foreground underline underline-offset-4">
              Match data
            </Link>{" "}
            can pair those up.
          </Hint>
        </section>
      </Settings>
      {message}
    </div>
  );
}

/** A cell's text, with dots for the spaces that shouldn't be there. */
function Text({ c, tag }: { c: Cell | undefined; tag?: boolean }) {
  const t = shown(c);
  if (!t) return <span className="italic text-muted-foreground">empty</span>;
  const parts = t.split(/(^[ \u00a0\t]+|[ \u00a0\t]+$|[ \u00a0\t]{2,}|\u00a0)/);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className="font-bold text-amber-600 dark:text-amber-400">
            {"·".repeat(p.length)}
          </span>
        ) : (
          p
        ),
      )}
      {tag && c?.n == null && <Tag>Text</Tag>}
    </>
  );
}
const Pair = ({ x, id, csv }: { x: Change; id: FixId; csv: boolean }) => {
  const [a, b]: [ReactNode, ReactNode] = x.c < 0 ? [x.same ? `Same as row ${x.same}` : "Empty row", "Removed"] : [<Text key="a" c={x.before} tag={!csv && (id === "nt" || id === "dt")} />, shown(x.after)];
  return (
    <>
      <span className="min-w-0 break-words whitespace-pre-wrap text-muted-foreground">{a}</span>
      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label="becomes" />
      <b className="min-w-0 break-words font-semibold">{b}</b>
    </>
  );
};

function Fix({ id, name, hint, on, list, csv, open, onOpen, onSwitch, children }: { id: FixId; name: string; hint: string; on: boolean; list: Change[]; csv: boolean; open: boolean; onOpen: () => void; onSwitch: (v: boolean) => void; children?: ReactNode }) {
  const [part, setPart] = useState(PART);
  // An example that shows something: not one that looks the same before and after, if there's another.
  const best = list.slice(0, 200).find((x) => x.c < 0 || shown(x.before) !== shown(x.after)) ?? list[0];
  return (
    <li data-fix={id} className="flex gap-3.5 border-t border-border py-4 first:border-t-0">
      <Switch id={`fix-${id}`} checked={on} onCheckedChange={onSwitch} className="mt-1" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <label htmlFor={`fix-${id}`} className="min-w-0 cursor-pointer">
            <span className="block text-sm font-semibold">{name}</span>
            <span className="block text-[13px] leading-relaxed text-muted-foreground">{hint}</span>
          </label>
          <span className="text-[15px] font-semibold tabular-nums">{list.length.toLocaleString("en-GB")}</span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px]">
          <span className={cn("flex min-w-0 items-center gap-2.5 rounded-lg bg-surface px-3 py-1.5", !on && "opacity-55")}>
            <Pair x={best} id={id} csv={csv} />
          </span>
          {list.length > 1 && (
            <TextButton aria-expanded={open} aria-label={open ? `Show less of ${name}` : `See all ${list.length} of ${name}`} onClick={onOpen}>
              {open ? "Show less" : `See all ${list.length.toLocaleString("en-GB")}`}
            </TextButton>
          )}
        </div>
        {children}
        {open && (
          <ol className="motion-enter mt-3 max-h-80 overflow-auto rounded-xl border border-border text-[13.5px]" tabIndex={0} aria-label={`${name}, all changes`}>
            {list.slice(0, part).map((x, i) => (
              <li key={i} className="flex items-center gap-2.5 border-t border-border px-3 py-2 first:border-t-0">
                <span className="w-16 shrink-0 text-xs tabular-nums text-muted-foreground">Row {x.r}</span>
                <Pair x={x} id={id} csv={csv} />
              </li>
            ))}
            {list.length > part && (
              <li className="border-t border-border p-2">
                <Button size="sm" variant="outline" onClick={() => setPart(part + 500)}>
                  Show more, {(list.length - part).toLocaleString("en-GB")} left
                </Button>
              </li>
            )}
          </ol>
        )}
      </div>
    </li>
  );
}

/** How to read dates such as 03/04/2026, and how to write all of them. */
function DateAsk({ dates, o, set }: { dates: ReturnType<typeof study>["dates"] extends Map<number, infer D> ? D[] : never; o: Options; set: (p: Partial<Options>) => void }) {
  const d = dates.find((x) => x.either.length) ?? dates[0];
  const order = orderFor(d, o);
  const eg = d.either[0];
  const [a, b] = (eg ?? "03/04/2026").split(/[-/. ]/).map(Number);
  const month = (m: number) => new Date(2026, m - 1, 1).toLocaleString("en-GB", { month: "long" });
  const example = (look: DateLook) => formatNumber(serialOf({ y: 2026, m: 1, d: 5 })!, formatFor(d, look, order), {}).text;
  const looks: DateLook[] = lookFor(d, { ...o, look: null }) === "same" ? ["same", "slash", "word", "iso"] : ["slash", "word", "iso"];
  return (
    <div className="mt-3 flex flex-col gap-3">
      {eg && (
        <p className="text-[13.5px] leading-relaxed text-muted-foreground">
          <b className="text-foreground">
            {listOf(d.either.slice(0, 2))}
            {d.either.length > 2 && ` and ${d.either.length - 2} more`} could be read two ways.
          </b>{" "}
          {d.sure ? `Other dates in this column have the ${d.order === "dmy" ? "day" : "month"} first.` : order ? "" : "Nothing else in this column shows which is right, so they’re left alone until you choose."}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {eg && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-sm font-medium">Read {eg} as</span>
            <SelectMenu<DateOrder | "">
              label={`Read ${eg} as`}
              value={order}
              items={[
                { value: "dmy", label: `Day first, ${a} ${month(b)}` },
                { value: "mdy", label: `Month first, ${month(a)} ${b}` },
                { value: "", label: "Leave these as they are" },
              ]}
              onChange={(v) => set({ order: v })}
              className="h-10 w-full"
            />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium">Write dates like</span>
          <SelectMenu<DateLook> label="Write dates like" value={lookFor(d, o)} items={looks.map((l) => ({ value: l, label: example(l) }))} onChange={(v) => set({ look: v })} className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}

function After({ sheet, x, csv }: { sheet: SheetTable; x: Cleaned; csv: boolean }) {
  const nums = useMemo(() => sheet.cols.map(({ c }) => x.lines.slice(0, 60).some((l) => l.cells[c]?.n != null && !csv)), [sheet, x, csv]);
  return (
    <Grid
      label="The sheet after the fixes"
      heads={sheet.cols.map((c, i) => ({ name: shown(x.head.cells[c.c]) || c.name, num: nums[i] }))}
      rows={x.lines.map((l) => {
        const blank = !l.cells.some((c) => c?.t);
        const cells: GridCell[] =
          l.gone && blank
            ? [{ v: "Empty row, removed", span: sheet.cols.length, className: "text-muted-foreground" }]
            : sheet.cols.map(({ c }) => {
                const hit = !l.gone && l.was.has(c);
                return { v: shown(l.cells[c]), num: l.cells[c]?.n != null && !csv, className: hit ? "bg-amber-500/15 font-semibold" : undefined, title: hit ? `Was: ${shown(l.was.get(c)) || "empty"}` : l.gone ? `Same as row ${l.same}, removed` : undefined };
              });
        return { key: l.r, n: l.r, className: l.gone && !blank ? "text-muted-foreground line-through" : undefined, cells };
      })}
    />
  );
}
