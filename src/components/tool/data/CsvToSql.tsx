"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { type Dialect, sqlColumns, tableNameFrom, tableToSql } from "@/lib/data/convert";
import { baseName } from "@/lib/data/csv";
import { CsvBar, OutputPanel, SAMPLE_CSV, useCsv } from "./CsvParts";
import { DataIntake, type DataSource } from "./DataIntake";

export function CsvToSql() {
  const [source, setSource] = useState<DataSource | null>(null);
  const csv = useCsv(source);
  const [dialect, setDialect] = useState<Dialect>("postgres");
  const [table, setTable] = useState("");
  const [create, setCreate] = useState(true);
  const [emptyNull, setEmptyNull] = useState(true);
  const p = csv.parsed;
  const cols = useMemo(() => (p ? sqlColumns(p, dialect) : []), [p, dialect]);
  const sql = useMemo(() => (p ? tableToSql(p, { dialect, table, create, emptyNull }) : ""), [p, dialect, table, create, emptyNull]);

  if (!source || !p)
    return (
      <DataIntake
        kind="csv"
        sample={SAMPLE_CSV}
        onLoad={(s) => {
          setSource(s);
          setTable(tableNameFrom(s.name));
        }}
      />
    );

  return (
    <div className="flex flex-col gap-4">
      <CsvBar source={source} csv={csv} onReset={() => setSource(null)} />
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
        <section aria-label="Options" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <Segmented
            label="Database"
            value={dialect}
            options={[
              { value: "postgres", label: "PostgreSQL" },
              { value: "mysql", label: "MySQL" },
              { value: "sqlite", label: "SQLite" },
            ]}
            onChange={setDialect}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sql-table">Table name</Label>
            <Input id="sql-table" value={table} spellCheck={false} onChange={(e) => setTable(e.target.value)} placeholder="my_table" className="font-mono text-[13px]" />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="sql-create" checked={create} onCheckedChange={setCreate} />
            <Label htmlFor="sql-create">Add CREATE TABLE</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="sql-null" checked={emptyNull} onCheckedChange={setEmptyNull} />
            <Label htmlFor="sql-null">Empty cells as NULL</Label>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Column types</p>
            <ul aria-label="Column types" className="flex flex-col gap-1 text-[13px]">
              {cols.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-1.5">
                  <span className="truncate">{c.name}</span>
                  <code className="shrink-0 font-mono text-xs text-muted-foreground">{c.type}</code>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Picked from every value in the column. Values with a leading zero, like ZIP codes, stay text.</p>
          </div>
        </section>
        <OutputPanel title="SQL" label="SQL" text={sql} file={`${baseName(source.name)}.sql`} type="application/sql" />
      </div>
    </div>
  );
}
