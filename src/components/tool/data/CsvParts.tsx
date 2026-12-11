"use client";

import { ArrowDown, ArrowLeft, ArrowUp, Download } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";
import { Switch } from "@/components/ui/switch";
import { DELIMITER_NAMES, type Delimiter, type ParsedCsv, parseCsv } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { cn, formatBytes } from "@/lib/utils";
import type { DataSource } from "./DataIntake";

export const SAMPLE_CSV = {
  name: "customers.csv",
  text: `name,email,city,joined,spent,zip,active
Ana Silva,ana@example.com,Lisbon,2026-03-14,129.50,01100,true
Ben Okafor,ben@example.com,Lagos,2026-05-02,80,10001,false
"Chen, Li",li@example.com,Shanghai,2026-01-27,342.10,200000,true
Dana Novak,dana@example.com,Prague,2026-07-09,,11000,true
Ben Okafor,ben@example.com,Lagos,2026-05-02,80,10001,false
Eli Cohen,eli@example.com,Haifa,2026-09-30,15.75,03100,false
`,
};

const n = (x: number) => x.toLocaleString("en");

/** Parses the source with the chosen separator and header setting. */
export function useCsv(source: DataSource | null) {
  const [delimiter, setDelimiter] = useState<Delimiter | "auto">("auto");
  const [header, setHeader] = useState(true);
  const parsed = useMemo(() => (source ? parseCsv(source.text, { delimiter: delimiter === "auto" ? undefined : delimiter, header }) : null), [source, delimiter, header]);
  return { parsed, delimiter, setDelimiter, header, setHeader };
}

/** File name, size and the reading settings, above every CSV tool. */
export function CsvBar({ source, csv, onReset, children }: { source: DataSource; csv: ReturnType<typeof useCsv>; onReset: () => void; children?: ReactNode }) {
  const p = csv.parsed!;
  const notes = [
    p.uneven > 0 && `${n(p.uneven)} ${p.uneven === 1 ? "row was" : "rows were"} short and got empty cells at the end.`,
    p.renamed > 0 && `${p.renamed} ${p.renamed === 1 ? "column was" : "columns were"} empty or repeated and got a new name.`,
  ].filter(Boolean);
  return (
    <section aria-label="Your data" className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{source.name}</p>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {n(p.rows.length)} {p.rows.length === 1 ? "row" : "rows"} · {p.headers.length} {p.headers.length === 1 ? "column" : "columns"}
            {source.size > 0 && ` · ${formatBytes(source.size)} · ${source.encoding}`}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onReset}>
          <ArrowLeft /> Different file
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Separator</span>
          <SelectMenu
            label="Separator"
            size="sm"
            value={csv.delimiter}
            onChange={csv.setDelimiter}
            items={[
              { value: "auto" as const, label: `Detect (${DELIMITER_NAMES[p.delimiter].toLowerCase()})` },
              ...(Object.keys(DELIMITER_NAMES) as Delimiter[]).map((d) => ({ value: d, label: DELIMITER_NAMES[d] })),
            ]}
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch id="csv-header" checked={csv.header} onCheckedChange={csv.setHeader} />
          <Label htmlFor="csv-header">First row is headers</Label>
        </div>
        {children}
      </div>
      {notes.length > 0 && <p className="text-xs text-muted-foreground">{notes.join(" ")}</p>}
    </section>
  );
}

export type Sort = { col: number; dir: 1 | -1 } | null;

/** The first rows as a table. Headers can be clicked to sort when `onSort` is given. */
export function TablePreview({ headers, rows, total, limit = 200, sort, onSort }: { headers: string[]; rows: string[][]; total?: number; limit?: number; sort?: Sort; onSort?: (col: number) => void }) {
  const shown = rows.slice(0, limit);
  const all = total ?? rows.length;
  return (
    <div className="flex flex-col gap-2">
      <div className="max-h-[32rem] overflow-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-left text-[13px] tabular-nums">
          <thead className="sticky top-0 z-[1] bg-muted">
            <tr>
              <th scope="col" className="w-10 border-b border-border px-2 py-2 text-right font-normal text-muted-foreground">
                #
              </th>
              {headers.map((h, i) => {
                const dir = sort?.col === i ? sort.dir : 0;
                return (
                  <th key={i} scope="col" aria-sort={dir === 1 ? "ascending" : dir === -1 ? "descending" : undefined} className="whitespace-nowrap border-b border-border px-3 py-2 font-semibold">
                    {onSort ? (
                      <button type="button" onClick={() => onSort(i)} className="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:bg-background">
                        {h}
                        {dir === 1 ? <ArrowUp className="size-3.5" aria-hidden="true" /> : dir === -1 ? <ArrowDown className="size-3.5" aria-hidden="true" /> : null}
                      </button>
                    ) : (
                      h
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, ri) => (
              <tr key={ri} className="even:bg-surface">
                <td className="px-2 py-1.5 text-right text-muted-foreground">{ri + 1}</td>
                {headers.map((_, ci) => (
                  <td key={ci} className="max-w-72 truncate whitespace-nowrap px-3 py-1.5" title={r[ci]}>
                    {r[ci]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="px-4 py-6 text-center text-sm text-muted-foreground">No rows to show.</p>}
      </div>
      {all > shown.length && (
        <p className="text-xs text-muted-foreground">
          Showing the first {n(shown.length)} of {n(all)} rows. Downloads include every row.
        </p>
      )}
    </div>
  );
}

const PREVIEW_CHARS = 200_000;

/** A code result with Copy and Download. Very long results show their start, and the download has it all. */
export function OutputPanel({ title, text, file, type, label, extra }: { title: string; text: string; file: string; type: string; label: string; extra?: ReactNode }) {
  const cut = text.length > PREVIEW_CHARS;
  return (
    <section aria-label={`${title} result`} className="motion-enter flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{title}</p>
        <span className="flex flex-wrap items-center gap-2">
          {!cut && <CopyButton text={text} label={`Copy the ${label}`} />}
          <Button onClick={() => downloadBlob(new Blob([text], { type }), file)}>
            <Download /> Download {file.split(".").pop()!.toUpperCase()}
          </Button>
        </span>
      </div>
      {extra}
      <pre aria-label={label} className={cn("max-h-[32rem] min-h-48 overflow-auto whitespace-pre rounded-lg bg-surface p-4 font-mono text-[13px] leading-relaxed")}>{cut ? text.slice(0, PREVIEW_CHARS) : text}</pre>
      <p className="text-xs text-muted-foreground">
        {cut ? `The preview shows the start. The download has all ${formatBytes(new Blob([text]).size)}.` : `${formatBytes(new Blob([text]).size)}`}
      </p>
    </section>
  );
}

export type { ParsedCsv };
