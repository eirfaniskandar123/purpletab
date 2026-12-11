"use client";

import { Download, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { Switch } from "@/components/ui/switch";
import { cleanTable } from "@/lib/data/clean";
import { tableToJson } from "@/lib/data/convert";
import { baseName, type Delimiter, writeCsv } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { cn } from "@/lib/utils";
import { CsvBar, SAMPLE_CSV, type Sort, TablePreview, useCsv } from "./CsvParts";
import { DataIntake, type DataSource } from "./DataIntake";

const n = (x: number) => x.toLocaleString("en");

export function CsvStudio() {
  const [source, setSource] = useState<DataSource | null>(null);
  const csv = useCsv(source);
  const p = csv.parsed;
  const [trim, setTrim] = useState(false);
  const [dropEmpty, setDropEmpty] = useState(true);
  const [dedupe, setDedupe] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>(null);
  const [hiddenCols, setHiddenCols] = useState<Set<number>>(new Set());
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [out, setOut] = useState<Delimiter>(",");
  const [bom, setBom] = useState(false);
  const q = useDeferredValue(search);

  const keep = useMemo(() => (p ? p.headers.map((_, i) => i).filter((i) => !hiddenCols.has(i)) : []), [p, hiddenCols]);
  const view = useMemo(() => (p ? cleanTable(p, { trim, dropEmpty, dedupe, search: q, sort, keep }) : null), [p, trim, dropEmpty, dedupe, q, sort, keep]);

  if (!source || !p || !view)
    return (
      <DataIntake
        kind="csv"
        sample={SAMPLE_CSV}
        onLoad={(s) => {
          setSource(s);
          setSort(null);
          setHiddenCols(new Set());
          setSearch("");
        }}
      />
    );

  // Sort indexes refer to the full table; the preview shows only the kept columns.
  const shownSort: Sort = sort && keep.includes(sort.col) ? { col: keep.indexOf(sort.col), dir: sort.dir } : null;
  const onSort = (shown: number) => {
    const col = keep[shown];
    setSort((s) => (s?.col !== col ? { col, dir: 1 } : s.dir === 1 ? { col, dir: -1 } : null));
  };
  const toggleCol = (i: number) =>
    setHiddenCols((h) => {
      const next = new Set(h);
      if (next.has(i)) next.delete(i);
      else if (keep.length > 1) next.add(i);
      return next;
    });

  const changes = [
    view.trimmed > 0 && `${n(view.trimmed)} ${view.trimmed === 1 ? "cell" : "cells"} trimmed`,
    view.empties > 0 && `${n(view.empties)} empty ${view.empties === 1 ? "row" : "rows"} removed`,
    view.dupes > 0 && `${n(view.dupes)} repeated ${view.dupes === 1 ? "row" : "rows"} removed`,
    view.hidden > 0 && `${n(view.hidden)} ${view.hidden === 1 ? "row doesn't" : "rows don't"} match the search`,
    hiddenCols.size > 0 && `${hiddenCols.size} ${hiddenCols.size === 1 ? "column" : "columns"} left out`,
  ].filter(Boolean) as string[];

  const download = () => {
    const name = `${baseName(source.name)}-clean.${format}`;
    if (format === "json") downloadBlob(new Blob([tableToJson(view, { shape: "objects", types: true, indent: 2 })], { type: "application/json" }), name);
    else downloadBlob(new Blob([writeCsv(view, { delimiter: out, bom })], { type: "text/csv" }), name);
  };

  return (
    <div className="flex flex-col gap-4">
      <CsvBar source={source} csv={csv} onReset={() => setSource(null)} />

      <section aria-label="Clean up" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input aria-label="Search rows" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search rows" className="pl-9" />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="csv-trim" checked={trim} onCheckedChange={setTrim} />
            <Label htmlFor="csv-trim">Trim spaces</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="csv-empty" checked={dropEmpty} onCheckedChange={setDropEmpty} />
            <Label htmlFor="csv-empty">Remove empty rows</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="csv-dupes" checked={dedupe} onCheckedChange={setDedupe} />
            <Label htmlFor="csv-dupes">Remove repeated rows</Label>
          </div>
        </div>
        <div role="group" aria-label="Columns to keep" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm text-muted-foreground">Columns</span>
          {p.headers.map((h, i) => {
            const on = !hiddenCols.has(i);
            return (
              <button
                key={i}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCol(i)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[13px] transition-colors",
                  on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground line-through hover:text-foreground",
                )}
              >
                {h}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Table" className="motion-enter flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-semibold">
            {n(view.rows.length)} {view.rows.length === 1 ? "row" : "rows"}
          </p>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {changes.length ? changes.join(" · ") : "Click a column name to sort."}
          </p>
        </div>
        <TablePreview headers={view.headers} rows={view.rows} sort={shownSort} onSort={onSort} />
      </section>

      <section aria-label="Download" className="motion-enter flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-border bg-card px-5 py-4">
        <Segmented
          label="Format"
          className="w-full sm:w-48"
          value={format}
          options={[
            { value: "csv", label: "CSV" },
            { value: "json", label: "JSON" },
          ]}
          onChange={setFormat}
        />
        {format === "csv" && (
          <>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Separator</span>
              <SelectMenu
                label="Separator for the download"
                size="sm"
                value={out}
                onChange={setOut}
                items={[
                  { value: ",", label: "Comma" },
                  { value: ";", label: "Semicolon", meta: "Excel in much of Europe" },
                  { value: "\t", label: "Tab" },
                ]}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch id="csv-bom" checked={bom} onCheckedChange={setBom} />
              <Label htmlFor="csv-bom">Made for Excel</Label>
            </div>
          </>
        )}
        <Button className="sm:ml-auto" onClick={download} disabled={!view.rows.length}>
          <Download /> Download {format.toUpperCase()}
        </Button>
        {format === "csv" && bom && <p className="w-full text-xs text-muted-foreground">Adds a mark at the start of the file so Excel shows accented letters, like é and ñ, correctly.</p>}
      </section>
    </div>
  );
}
