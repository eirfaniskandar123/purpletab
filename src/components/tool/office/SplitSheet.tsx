"use client";

/** Split a sheet: one long sheet goes in, and a file for each branch, month or part comes out. */
import { ChevronRight, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { many, Tick } from "@/components/tool/data/match/parts";
import { Main, Settings, SwitchRow } from "@/components/tool/design/parts";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Counter } from "@/components/tool/text/Counter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { downloadBlob } from "@/lib/image/process";
import { baseName } from "@/lib/data/csv";
import { type Book, type SheetTable, shown } from "@/lib/match/table";
import { safeFile, xlsxBlob } from "@/lib/office/out";
import { different, type Group, groupRows, guessColumn, hiddenLine, type How, isDateColumn, makeSplit, MAX_FILES, MAX_SHEETS, type Naming, orderIn, outNames, type Part, type SplitPlan } from "@/lib/office/split";
import { bareCells, type DateOrder } from "@/lib/office/values";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { BareNote, FileBar, Grid, Hint, listOf, paint, ready, Start, Sum, useSay, useSheetFile, Warn, Working } from "./parts";
import { splitSample } from "./samples";

const LIST = 40;

export function SplitSheet() {
  const f = useSheetFile();
  useHandoff(f.add);
  if (!f.open) return <Start title="Drop a long spreadsheet" hint="Excel or CSV, up to 50 MB. It stays on your device." busy={f.busy} error={f.error} onFiles={f.add} onSample={() => f.sample(splitSample())} />;
  const { book, sheet, sample } = f.open;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ErrorNote text={f.error} />
      <FileBar book={book} sheet={sheet} sample={sample} onSheet={f.setSheet} onFiles={f.add} onClose={f.close} />
      <Editor key={`${sheet.id}-${sheet.hi}`} book={book} raw={sheet} />
    </div>
  );
}

function Editor({ book, raw }: { book: Book; raw: SheetTable }) {
  const sheet = useMemo(() => ready(raw), [raw]);
  const dates = useMemo(() => sheet.cols.filter((c) => isDateColumn(sheet, c.c)), [sheet]);
  const best = useMemo(() => guessColumn(sheet), [sheet]);
  const kinds = useMemo(() => sheet.cols.map((c) => ({ value: String(c.c), label: `${c.name}, ${different(sheet, c.c).toLocaleString("en-GB")} different` })), [sheet]);
  const bare = useMemo(() => bareCells(sheet), [sheet]);
  const [plan, setPlan] = useState<SplitPlan>(() => ({ how: "col", col: best, dateCol: dates[0]?.c ?? -1, part: "month", size: Math.min(1000, Math.max(1, Math.ceil(sheet.rows.length / 2))), join: true, blank: "own" }));
  const set = (p: Partial<SplitPlan>) => {
    setPlan({ ...plan, ...p });
    if (!("join" in p) && !("blank" in p)) {
      setOff(new Set());
      setOpen(null);
      setAll(false);
    }
  };
  const [off, setOff] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [save, setSave] = useState<"files" | "tabs">("files");
  const [naming, setNaming] = useState<Naming>("both");
  const [done, setDone] = useState<number | null>(null);
  const [say, message] = useSay();

  const tabs = save === "tabs";
  const { groups, blank, totals } = useMemo(() => groupRows(sheet, plan), [sheet, plan]);
  const names = useMemo(() => outNames(book.name, groups, naming, tabs), [book.name, groups, naming, tabs]);
  const on = groups.filter((g) => !off.has(g.id));
  const rows = on.reduce((a, g) => a + g.rows.length, 0);
  const tiny = plan.how === "col" && groups.length > 12 && groups.every((g) => g.rows.length < 2);
  const max = tabs ? MAX_SHEETS : MAX_FILES;
  const word = tabs ? "sheet" : "file";
  const colName = (c: number) => sheet.cols.find((x) => x.c === c)?.name ?? "";
  const key = plan.how === "col" ? plan.col : plan.how === "date" ? plan.dateCol : -1;
  const unsure = plan.how === "date" && dates.length > 0 && !orderIn(sheet, plan.dateCol).sure;
  const hidden = hiddenLine(sheet);

  const run = async () => {
    setDone(0);
    await paint();
    try {
      const at = new Map(groups.map((g, i) => [g.id, names[i]]));
      const files = await makeSplit(book, sheet, on, on.map((g) => at.get(g.id)!), tabs, setDone);
      if (files.length === 1) {
        downloadBlob(xlsxBlob(files[0].bytes), files[0].name);
        say(`Saved ${files[0].name}.`);
      } else {
        const { default: Zip } = await import("jszip");
        const zip = new Zip();
        for (const x of files) zip.file(x.name, x.bytes);
        const name = `${safeFile(`${baseName(book.name)}-split`)}.zip`;
        downloadBlob(await zip.generateAsync({ type: "blob" }), name);
        say(`Saved ${name}, with ${many(files.length, "file")} inside.`);
      }
    } catch (e) {
      console.error(e);
      say("The files couldn’t be made. Your device may be low on memory.");
    } finally {
      setDone(null);
    }
  };

  const list = groups.slice(0, tiny ? 5 : all ? Infinity : LIST);
  return (
    <div className="flex flex-wrap items-start gap-4">
      <Main label="How to split">
        <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4">
          <Segmented<How>
            label="How to split"
            className="w-full max-w-[25rem]"
            value={plan.how}
            options={[
              { value: "col", label: "By a column" },
              { value: "date", label: "By date" },
              { value: "rows", label: "By number of rows" },
            ]}
            onChange={(how) => set({ how })}
          />
          {plan.how === "col" && (
            <Pick label="Column">
              <SelectMenu label="Column" value={String(plan.col)} items={kinds} onChange={(v) => set({ col: Number(v) })} className="h-10 w-60 max-w-full" />
            </Pick>
          )}
          {plan.how === "date" && dates.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {dates.length > 1 && (
                <Pick label="Date column">
                  <SelectMenu label="Date column" value={String(plan.dateCol)} items={dates.map((d) => ({ value: String(d.c), label: d.name }))} onChange={(v) => set({ dateCol: Number(v) })} className="h-10 w-40" />
                </Pick>
              )}
              <Pick label={dates.length > 1 ? `A ${word} for` : `${dates[0].name}, a ${word} for`}>
                <SelectMenu<Part>
                  label={`A ${word} for`}
                  value={plan.part}
                  items={[
                    { value: "month", label: "Each month" },
                    { value: "quarter", label: "Each quarter" },
                    { value: "year", label: "Each year" },
                  ]}
                  onChange={(part) => set({ part })}
                  className="h-10 w-40"
                />
              </Pick>
            </div>
          )}
          {plan.how === "rows" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="split-size">Rows in each {word}</Label>
              <Counter id="split-size" label="Rows" value={plan.size} min={1} max={Math.max(1, sheet.rows.length)} step={plan.size >= 200 ? 100 : 5} onChange={(size) => set({ size })} />
            </div>
          )}
        </div>
        {plan.how === "date" && !dates.length && <Warn>None of the columns look like dates. Split by a column instead.</Warn>}
        {unsure && (
          <Warn>
            <p>Dates such as 3/4/2026 in {colName(plan.dateCol)} could be read two ways. What comes first?</p>
            <Segmented<DateOrder>
              label="What comes first in the dates"
              className="mt-2.5 w-48"
              value={plan.order ?? "dmy"}
              options={[
                { value: "dmy", label: "Day" },
                { value: "mdy", label: "Month" },
              ]}
              onChange={(order) => set({ order })}
            />
          </Warn>
        )}
        {tiny && (
          <Warn>
            <p>
              <b>Every {word} would have one row.</b> {colName(plan.col)} is different on each row. Pick a column that repeats{best !== plan.col ? `, such as ${colName(best)}` : ""}.
            </p>
            {best !== plan.col && (
              <Button variant="outline" size="sm" className="mt-2.5" onClick={() => set({ col: best })}>
                Use {colName(best)}
              </Button>
            )}
          </Warn>
        )}
        <BareNote n={bare} />
        {(plan.how !== "date" || dates.length > 0) && (
          <ul className="overflow-hidden rounded-xl border border-border">
            {list.map((g, i) => (
              <Out key={g.id} g={g} name={names[i]} sheet={sheet} col={key} on={!off.has(g.id)} open={open === g.id} onOpen={() => setOpen(open === g.id ? null : g.id)} onTick={() => setOff((was) => (was.has(g.id) ? new Set([...was].filter((x) => x !== g.id)) : new Set([...was, g.id])))} />
            ))}
          </ul>
        )}
        {tiny && <Hint>And {many(groups.length - 5, "more", "more")}.</Hint>}
        {!tiny && !all && groups.length > LIST && (
          <Button variant="outline" className="self-start" onClick={() => setAll(true)}>
            Show all {groups.length.toLocaleString("en-GB")}
          </Button>
        )}
      </Main>

      <Settings label="Settings">
        {(plan.how === "col" || (plan.how === "date" && blank > 0)) && (
          <Section title="Values">
            {plan.how === "col" && <SwitchRow id="split-join" label="Join different spellings" hint="“North”, “north” and “North ” go together" checked={plan.join} onChange={(join) => set({ join })} />}
            {blank > 0 && (
              <Pick label={`${many(blank, "row")} without a ${plan.how === "date" ? "date" : "value"}`}>
                <SelectMenu<"own" | "out">
                  label="Rows without a value"
                  value={plan.blank}
                  items={[
                    { value: "own", label: `Put them in their own ${word}` },
                    { value: "out", label: "Leave them out" },
                  ]}
                  onChange={(b) => set({ blank: b })}
                  className="h-10 w-full"
                />
              </Pick>
            )}
          </Section>
        )}
        <Section title="Save">
          <Segmented<"files" | "tabs">
            label="Save as"
            value={save}
            options={[
              { value: "files", label: "Separate files" },
              { value: "tabs", label: "Sheets in one file" },
            ]}
            onChange={setSave}
          />
          {!tabs && (
            <Pick label="File names">
              <SelectMenu<Naming>
                label="File names"
                value={naming}
                items={[
                  { value: "both", label: "File name, then value" },
                  { value: "flip", label: "Value, then file name" },
                  { value: "one", label: "Value only" },
                ]}
                onChange={setNaming}
                className="h-10 w-full"
              />
            </Pick>
          )}
        </Section>
        <section className="flex flex-col gap-3 border-t border-border px-5 py-4">
          <Sum title={`${many(on.length, word)}, ${many(rows, "row")}`} line={on.length === groups.length ? "Each one has the headings" : `${many(groups.length - on.length, word)} left out`} />
          {on.length > max && (
            <Warn role="alert">
              Up to {max} {word}s fit in one download. Untick some, or pick a column with fewer values.
            </Warn>
          )}
          <Button size="lg" disabled={!on.length || on.length > max || done !== null} onClick={() => void run()}>
            <Working on={done !== null}>
              <Download aria-hidden="true" />
            </Working>
            {done !== null ? (on.length > 5 && !tabs ? `Making ${Math.min(on.length, done + 1)} of ${on.length}…` : "Making it…") : `Download ${tabs || on.length === 1 ? "Excel file" : "ZIP"}`}
          </Button>
          <Hint>{tabs ? "Colours, widths and number formats stay. Formulas become their results." : "Each file has only its own rows. Nothing from the other files is hidden inside, so you can send them on."}</Hint>
          {totals > 0 && <Hint>{many(totals, "total row")} left out, because {totals === 1 ? "it adds" : "they add"} up more than one {word}.</Hint>}
          {hidden && <Hint>Your sheet has {hidden}. They’re shown in the new {word}s, so check them before you send any.</Hint>}
        </section>
      </Settings>
      {message}
    </div>
  );
}

const Pick = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <span className="text-sm font-medium">{label}</span>
    {children}
  </div>
);

function Out({ g, name, sheet, col, on, open, onOpen, onTick }: { g: Group; name: string; sheet: SheetTable; col: number; on: boolean; open: boolean; onOpen: () => void; onTick: () => void }) {
  return (
    <li className="border-t border-border first:border-t-0">
      <div className="flex items-center gap-1 pl-3">
        <button type="button" role="checkbox" aria-checked={on} aria-label={`Make ${name}`} onClick={onTick} className="-m-1 grid size-9 shrink-0 place-items-center rounded-md">
          <Tick on={on} />
        </button>
        <button type="button" aria-expanded={open} onClick={onOpen} className={cn("flex min-w-0 flex-1 items-center gap-3 px-2 py-3 pr-4 text-left", !on && "opacity-50")}>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[14.5px] font-semibold">{name}</b>
            {g.also.length > 0 ? <span className="block truncate text-[13px] text-muted-foreground">Also has {listOf(g.also.slice(0, 4).map((v) => `“${v}”`))}</span> : g.none ? <span className="block text-[13px] text-muted-foreground">These cells are empty</span> : null}
          </span>
          <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">{many(g.rows.length, "row")}</span>
          <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="px-3 pb-3">
          <Grid
            label={`Rows in ${name}`}
            numbered={false}
            first={20}
            className="max-h-96"
            heads={sheet.cols.map((c) => ({ name: c.name, num: g.rows.slice(0, 20).some((i) => sheet.rows[i].cells[c.c]?.n != null) }))}
            rows={g.rows.map((i) => ({ key: i, cells: sheet.cols.map((c) => ({ v: shown(sheet.rows[i].cells[c.c]), num: sheet.rows[i].cells[c.c]?.n != null, className: c.c === col ? "font-semibold" : undefined })) }))}
          />
        </div>
      )}
    </li>
  );
}
