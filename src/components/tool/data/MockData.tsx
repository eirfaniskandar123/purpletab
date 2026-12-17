"use client";

import { ArrowUp, Download, Plus, RefreshCw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Field, Toggle } from "@/components/tool/creator/parts";
import { CopyOutline } from "@/components/tool/file/parts";
import { Counter } from "@/components/tool/text/Counter";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { type Column, COLUMN_GROUPS, type ColumnOptions, type ColumnType, type Format, formatRows, type Locale, makeRows, type Preset, PRESETS, sqlName, type Value } from "@/lib/data/mock";
import { downloadBlob } from "@/lib/image/process";
import { cn, formatBytes } from "@/lib/utils";

const MAX_ROWS = 100_000;
const PREVIEW = 6;
const SHOWN = 12;
const TYPE_GROUPS = COLUMN_GROUPS.map((g) => ({ label: g.label, items: g.items.map(([value, label]) => ({ value, label })) }));
const MIME: Record<Format, string> = { csv: "text/csv", json: "application/json", sql: "application/sql" };
const newSeed = () => Math.random().toString(36).slice(2, 8);

/** A small text box for a number, kept as text while typing so "-" and "1." can be typed. */
function NumberBox({ id, label, value, onChange, className }: { id: string; label: string; value: number | undefined; onChange: (v: number | undefined) => void; className?: string }) {
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  return (
    <Input
      id={id}
      aria-label={label}
      placeholder={label}
      inputMode="decimal"
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        onChange(e.target.value.trim() === "" || !Number.isFinite(n) ? undefined : n);
      }}
      className={cn("h-8 w-24 px-2 text-sm tabular-nums", className)}
    />
  );
}

function ColumnRow({ c, i, count, onChange, onMove, onRemove }: { c: Column; i: number; count: number; onChange: (c: Column) => void; onMove: () => void; onRemove: () => void }) {
  const set = (o: Partial<ColumnOptions>) => onChange({ ...c, o: { ...c.o, ...o } });
  const id = `md-${i}`;
  const t = c.type;
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-surface p-2.5">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto] items-center gap-2">
        <Input aria-label={`Column ${i + 1} name`} value={c.name} spellCheck={false} onChange={(e) => onChange({ ...c, name: e.target.value })} className="h-9 font-mono text-[13px]" />
        <SelectMenu<ColumnType> label={`Column ${i + 1} kind of data`} size="sm" value={t} groups={TYPE_GROUPS} onChange={(v) => onChange({ ...c, type: v, o: { blank: c.o.blank } })} />
        <span className="flex">
          <Button variant="ghost" size="icon" className="size-8" aria-label={`Move ${c.name || "column"} up`} disabled={i === 0} onClick={onMove}>
            <ArrowUp />
          </Button>
          <Button variant="ghost" size="icon" className="size-8" aria-label={`Remove ${c.name || "column"}`} disabled={count === 1} onClick={onRemove}>
            <X />
          </Button>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        {t === "id" && (
          <>
            start at <NumberBox id={`${id}-start`} label="Start at" value={c.o.start ?? 1} onChange={(v) => set({ start: v })} />
          </>
        )}
        {(t === "number" || t === "price") && (
          <>
            from <NumberBox id={`${id}-min`} label="Lowest" value={c.o.min ?? (t === "price" ? 1 : 0)} onChange={(v) => set({ min: v })} className="w-20" />
            to <NumberBox id={`${id}-max`} label="Highest" value={c.o.max ?? 100} onChange={(v) => set({ max: v })} className="w-20" />
            {t === "number" && (
              <>
                decimals <NumberBox id={`${id}-dec`} label="Decimal places" value={c.o.decimals ?? 0} onChange={(v) => set({ decimals: v })} className="w-14" />
              </>
            )}
          </>
        )}
        {(t === "date" || t === "datetime") && <DateRangePicker id={`${id}-dates`} label="Between" start={c.o.from ?? "2025-01-01"} end={c.o.to ?? "2026-12-01"} onChange={(from, to) => set({ from, to })} className="w-auto" />}
        {t === "pick" && <Input aria-label="Values, split by commas" placeholder="Values, split by commas" value={c.o.list ?? ""} onChange={(e) => set({ list: e.target.value })} className="h-8 min-w-40 flex-1 text-sm" />}
        {t === "words" && (
          <>
            how many <NumberBox id={`${id}-words`} label="How many words" value={c.o.words ?? 3} onChange={(v) => set({ words: v })} className="w-14" />
          </>
        )}
        <span className="ml-auto flex items-center gap-1.5">
          blank <NumberBox id={`${id}-blank`} label="Blank cells, in percent" value={c.o.blank ?? 0} onChange={(v) => set({ blank: v == null ? undefined : Math.max(0, Math.min(90, v)) })} className="w-14 text-center" /> %
        </span>
      </div>
    </li>
  );
}

const show = (v: Value) => (v == null ? "" : String(v));

export function MockData() {
  const [preset, setPreset] = useState<Preset | null>("people");
  const [columns, setColumns] = useState<Column[]>(PRESETS.people.columns);
  const [table, setTable] = useState(PRESETS.people.table);
  const [count, setCount] = useState(100);
  const [locale, setLocale] = useState<Locale>("en");
  const [fixed, setFixed] = useState(true);
  const [seed, setSeed] = useState("localtab");
  const [format, setFormat] = useState<Format>("csv");
  // Each column row keeps its typed numbers while it's shown, so a preset or a new kind starts a fresh row.
  const [version, setVersion] = useState(0);

  const pick = (p: Preset) => {
    setPreset(p);
    setColumns(PRESETS[p].columns);
    setTable(PRESETS[p].table);
    setVersion((v) => v + 1);
  };
  const edit = (next: Column[]) => {
    setColumns(next);
    setPreset(null);
  };

  const sample = useMemo(() => makeRows(columns, Math.min(count, 200), locale, seed), [columns, count, locale, seed]);
  const shownText = formatRows(columns, sample.slice(0, SHOWN), format, table);
  const estimate = formatRows(columns, sample, format, table).length * (count / Math.max(1, sample.length));
  const file = `${sqlName(table) || "data"}.${format}`;
  const names = columns.map((c, i) => c.name.trim() || `column_${i + 1}`);
  const full = () => formatRows(columns, makeRows(columns, count, locale, seed), format, table);

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Columns" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Field label="Start from">
            <div role="group" aria-label="Start from" className="flex flex-wrap gap-1.5">
              {(Object.keys(PRESETS) as Preset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={preset === p}
                  onClick={() => pick(p)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[13px] transition-colors",
                    preset === p ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                  )}
                >
                  {PRESETS[p].label}
                </button>
              ))}
            </div>
          </Field>
          <div className="flex flex-wrap items-end gap-4">
            <Field id="md-rows" label="Rows">
              <Counter id="md-rows" label="Rows" value={count} min={1} max={MAX_ROWS} onChange={setCount} />
            </Field>
            <Field label="Names from">
              <Segmented<Locale>
                label="Names from"
                className="w-auto [&>button]:whitespace-nowrap"
                value={locale}
                options={[
                  { value: "en", label: "English" },
                  { value: "my", label: "Malaysia" },
                ]}
                onChange={setLocale}
              />
            </Field>
          </div>
        </div>
        <ul key={version} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-2">
          {columns.map((c, i) => (
            <ColumnRow
              key={`${i}-${c.type}`}
              c={c}
              i={i}
              count={columns.length}
              onChange={(n) => edit(columns.map((x, j) => (j === i ? n : x)))}
              onMove={() => edit(columns.map((x, j) => (j === i - 1 ? columns[i] : j === i ? columns[i - 1] : x)))}
              onRemove={() => edit(columns.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button variant="outline" size="sm" onClick={() => edit([...columns, { name: `column_${columns.length + 1}`, type: "words", o: {} }])} disabled={columns.length >= 40}>
            <Plus /> Add a column
          </Button>
          <Toggle id="md-fixed" label="Same data each time" checked={fixed} onChange={(v) => (setFixed(v), !v && setSeed(newSeed()))} />
          {fixed && (
            <span className="flex items-center gap-2">
              <label htmlFor="md-seed" className="text-sm text-muted-foreground">
                Seed
              </label>
              <Input id="md-seed" value={seed} spellCheck={false} autoComplete="off" onChange={(e) => setSeed(e.target.value)} className="h-8 w-36 text-sm" />
            </span>
          )}
        </div>
      </section>

      <section aria-label="Your data" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Save as">
              <Segmented<Format>
                label="Save as"
                className="w-auto [&>button]:whitespace-nowrap"
                value={format}
                options={[
                  { value: "csv", label: "CSV" },
                  { value: "json", label: "JSON" },
                  { value: "sql", label: "SQL" },
                ]}
                onChange={setFormat}
              />
            </Field>
            <Field id="md-table" label={format === "sql" ? "Table name" : "File name"}>
              <Input id="md-table" value={table} spellCheck={false} onChange={(e) => setTable(e.target.value)} className="h-9 w-48 font-mono text-[13px]" />
            </Field>
          </div>
          <Button variant="outline" size="sm" onClick={() => setSeed(newSeed())}>
            <RefreshCw /> New random rows
          </Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="w-px px-3 py-2 font-medium">#</th>
                {names.map((n, i) => (
                  <th key={i} className="px-3 py-2 font-medium whitespace-nowrap">
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sample.slice(0, PREVIEW).map((r, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  <td className="px-3 py-1.5 tabular-nums text-muted-foreground">{i + 1}</td>
                  {r.map((v, j) => (
                    <td key={j} className="px-3 py-1.5 whitespace-nowrap">
                      {v == null ? <span className="text-muted-foreground/70">blank</span> : show(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold">
            {file}
            <span className="ml-2 font-normal text-muted-foreground">
              {count.toLocaleString("en")} rows · about {formatBytes(estimate)}
            </span>
          </p>
          <pre aria-label="The start of the file" className="max-h-64 overflow-auto rounded-xl border border-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre">
            {shownText}
            {count > SHOWN && <span className="text-muted-foreground">{`… and ${(count - SHOWN).toLocaleString("en")} more rows in the file`}</span>}
          </pre>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={() => downloadBlob(new Blob([full()], { type: `${MIME[format]};charset=utf-8` }), file)}>
            <Download /> Download {file}
          </Button>
          <CopyOutline text={full} label="Copy" disabled={count > 20_000} />
        </div>
        <p className="text-xs text-muted-foreground">
          Emails use example.com and phone numbers use +1 555-01xx, numbers set aside for examples, so they can never reach a real person.{count > 20_000 && " Copying is for up to 20,000 rows; download bigger files."}
        </p>
      </section>
    </div>
  );
}
