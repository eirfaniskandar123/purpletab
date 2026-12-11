"use client";

import { ArrowLeft, ChevronRight, Download, Search, Table2 } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { baseName, writeCsv } from "@/lib/data/csv";
import { arrayToTable, findTables, formatPath, getAt, measure, type PathPart, preview, searchJson, unquote } from "@/lib/data/json-tools";
import { downloadBlob } from "@/lib/image/process";
import { formatJson, JsonError, type JsonNode, parseJson } from "@/lib/text/json";
import { cn, formatBytes } from "@/lib/utils";
import { TablePreview } from "./CsvParts";
import { DataIntake, type DataSource } from "./DataIntake";

const SAMPLE = {
  name: "orders.json",
  text: JSON.stringify(
    {
      shop: "Corner Books",
      updated: "2026-12-01T09:30:00Z",
      orders: [
        { id: 1041, customer: { name: "Ana Silva", city: "Lisbon" }, total: 42.5, paid: true, items: ["Dune", "Emma"] },
        { id: 1042, customer: { name: "Ben Okafor", city: "Lagos" }, total: 18, paid: false, items: ["Beloved"] },
        { id: 1043, customer: { name: "Chen Li", city: "Shanghai" }, total: 67.25, paid: true, items: ["Ulysses", "Middlemarch", "Kindred"], note: "Gift wrap" },
      ],
    },
    null,
    2,
  ),
};

const PAGE = 100;
const n = (x: number) => x.toLocaleString("en");
const same = (a: PathPart[], b: PathPart[]) => a.length === b.length && a.every((p, i) => p === b[i]);
const tone = (v: JsonNode) => (v.t === "str" ? "text-success" : v.t === "num" ? "text-sky-700 dark:text-sky-300" : v.t === "lit" ? "text-amber-800 dark:text-amber-200" : "text-muted-foreground");

function Row({ label, node, parts, depth, selected, onSelect }: { label: string; node: JsonNode; parts: PathPart[]; depth: number; selected: PathPart[]; onSelect: (p: PathPart[]) => void }) {
  const box = node.t === "obj" || node.t === "arr";
  // Open the first two levels, and any level on the way to the selected value.
  const onPath = selected.length > parts.length && parts.every((p, i) => p === selected[i]);
  const [open, setOpen] = useState(depth < 2 || onPath);
  const [shown, setShown] = useState(PAGE);
  const isSel = same(parts, selected);
  const kids: [string, JsonNode, PathPart][] = !box || !open ? [] : node.t === "obj" ? node.entries.map(([k, v]) => [unquote(k), v, unquote(k)]) : node.items.map((v, i) => [String(i), v, i]);
  return (
    <li role="treeitem" aria-label={label} aria-expanded={box ? open : undefined} aria-selected={isSel}>
      <div className={cn("flex min-w-0 items-center gap-1 rounded-md pr-2", isSel ? "bg-muted" : "hover:bg-surface")} style={{ paddingLeft: depth * 16 }}>
        {box ? (
          <button type="button" tabIndex={-1} aria-label={open ? `Fold ${label}` : `Open ${label}`} onClick={() => setOpen(!open)} className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground">
            <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} aria-hidden="true" />
          </button>
        ) : (
          <span className="size-6 shrink-0" />
        )}
        <button type="button" onClick={() => onSelect(parts)} className="flex min-w-0 flex-1 items-baseline gap-2 py-1 text-left font-mono text-[13px]">
          <span className="shrink-0 font-semibold">{label}</span>
          <span className={cn("truncate", tone(node))}>{preview(node)}</span>
        </button>
      </div>
      {kids.length > 0 && (
        <ul role="group">
          {kids.slice(0, shown).map(([l, v, p]) => (
            <Row key={`${String(p)}`} label={l} node={v} parts={[...parts, p]} depth={depth + 1} selected={selected} onSelect={onSelect} />
          ))}
          {kids.length > shown && (
            <li style={{ paddingLeft: (depth + 1) * 16 + 28 }}>
              <Button variant="ghost" size="sm" onClick={() => setShown(shown + PAGE)}>
                Show {n(Math.min(PAGE, kids.length - shown))} more of {n(kids.length - shown)}
              </Button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

export function JsonStudio() {
  const [source, setSource] = useState<DataSource | null>(null);
  const [selected, setSelected] = useState<PathPart[]>([]);
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());

  const parsed = useMemo(() => {
    if (!source) return null;
    try {
      const root = parseJson(source.text);
      return { ok: true as const, root, ...measure(root), tables: findTables(root) };
    } catch (e) {
      if (!(e instanceof JsonError)) throw e;
      return { ok: false as const, error: e, line: source.text.split("\n")[e.line - 1] ?? "" };
    }
  }, [source]);
  const root = parsed?.ok ? parsed.root : null;
  const found = useMemo(() => (root && q ? searchJson(root, q) : null), [root, q]);
  const node = root ? (getAt(root, selected) ?? root) : null;
  const table = useMemo(() => (node ? arrayToTable(node) : null), [node]);
  const value = useMemo(() => (node ? formatJson(node, { indent: 2, sortKeys: false }) : ""), [node]);

  if (!source || !parsed)
    return (
      <DataIntake
        kind="json"
        sample={SAMPLE}
        onLoad={(s) => {
          setSource(s);
          setSelected([]);
          setSearch("");
        }}
      />
    );

  const reset = (
    <Button variant="ghost" size="sm" onClick={() => setSource(null)}>
      <ArrowLeft /> Different file
    </Button>
  );

  if (!parsed.ok)
    return (
      <section aria-label="Your data" className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold">{source.name}</p>
          {reset}
        </div>
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
          <p className="font-semibold text-destructive">
            This isn&apos;t valid JSON. Line {parsed.error.line}, column {parsed.error.column}: {parsed.error.message}
          </p>
          <pre className="overflow-x-auto rounded-md bg-surface p-3 font-mono text-[13px]">
            {parsed.line.slice(0, 300)}
            {"\n"}
            {" ".repeat(Math.max(0, Math.min(300, parsed.error.column - 1)))}^
          </pre>
          <p className="text-sm text-muted-foreground">The JSON formatter shows the same mistake and is handy for fixing it.</p>
        </div>
      </section>
    );

  const path = formatPath(selected, "data");
  const tableName = selected.length ? String(selected[selected.length - 1]) : baseName(source.name);

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Your data" className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{source.name}</p>
            <p className="text-sm text-muted-foreground">
              Valid JSON · {n(parsed.values)} values · {parsed.depth} {parsed.depth === 1 ? "level" : "levels"} deep
              {source.size > 0 && ` · ${formatBytes(source.size)}`}
            </p>
          </div>
          {reset}
        </div>
        {parsed.tables.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-sm text-muted-foreground">Tables</span>
            {parsed.tables.map((t) => (
              <button
                key={formatPath(t.parts)}
                type="button"
                onClick={() => setSelected(t.parts)}
                className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[12.5px]", same(t.parts, selected) ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted")}
              >
                <Table2 className="size-3.5" aria-hidden="true" />
                {formatPath(t.parts) || "data"} · {n(t.rows)}
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-label="Tree" className="motion-enter flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input aria-label="Search keys and values" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search keys and values" className="pl-9" />
          </div>
          {found ? (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {found.matches.length ? `${found.more ? "First " : ""}${found.matches.length} ${found.matches.length === 1 ? "match" : "matches"}` : "Nothing found"}
              </p>
              <ul aria-label="Search results" className="max-h-[32rem] overflow-auto">
                {found.matches.map((m) => (
                  <li key={`${m.on}${formatPath(m.parts)}`}>
                    <button type="button" onClick={() => setSelected(m.parts)} className={cn("flex w-full min-w-0 flex-col rounded-md px-2 py-1.5 text-left hover:bg-surface", same(m.parts, selected) && "bg-muted")}>
                      <span className="truncate font-mono text-[13px] font-semibold">{formatPath(m.parts, "data")}</span>
                      <span className="truncate font-mono text-xs text-muted-foreground">{m.value}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ul role="tree" aria-label="JSON tree" className="max-h-[32rem] overflow-auto">
              <Row key={source.name + source.size} label="data" node={parsed.root} parts={[]} depth={0} selected={selected} onSelect={setSelected} />
            </ul>
          )}
        </section>

        <section aria-label="Selected value" className="motion-enter flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code aria-label="Path" className="min-w-0 truncate font-mono text-[13px] font-semibold">
              {path}
            </code>
            <span className="flex gap-1">
              <CopyButton text={path} label="Copy the path" />
            </span>
          </div>
          {table && table.rows.length > 0 ? (
            <>
              <p className="text-sm text-muted-foreground">
                {n(table.rows.length)} {table.rows.length === 1 ? "row" : "rows"} · {table.headers.length} {table.headers.length === 1 ? "column" : "columns"}. Nested keys become columns with a dot in their name.
              </p>
              <TablePreview headers={table.headers} rows={table.rows} limit={50} />
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => downloadBlob(new Blob([writeCsv(table, { bom: true })], { type: "text/csv" }), `${tableName}.csv`)}>
                  <Download /> Download CSV
                </Button>
                <CopyButton text={value} label="Copy the JSON" />
              </div>
            </>
          ) : (
            <>
              <pre aria-label="Value" className="max-h-[28rem] min-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface p-4 font-mono text-[13px]">
                {value.length > 100_000 ? `${value.slice(0, 100_000)}\n…` : value}
              </pre>
              <div className="flex flex-wrap items-center gap-2">
                <CopyButton text={value} label="Copy the JSON" />
                <span className="text-xs text-muted-foreground">Pick a list of items in the tree to see it as a table.</span>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
