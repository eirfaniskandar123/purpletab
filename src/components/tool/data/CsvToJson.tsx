"use client";

import { useMemo, useState } from "react";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { tableToJson } from "@/lib/data/convert";
import { baseName } from "@/lib/data/csv";
import { CsvBar, OutputPanel, SAMPLE_CSV, TablePreview, useCsv } from "./CsvParts";
import { DataIntake, type DataSource } from "./DataIntake";

export function CsvToJson() {
  const [source, setSource] = useState<DataSource | null>(null);
  const csv = useCsv(source);
  const [shape, setShape] = useState<"objects" | "arrays">("objects");
  const [types, setTypes] = useState(true);
  const [layout, setLayout] = useState<"pretty" | "rows">("pretty");
  const p = csv.parsed;
  const json = useMemo(() => (p ? tableToJson(p, { shape, types, indent: layout === "pretty" ? 2 : 0 }) : ""), [p, shape, types, layout]);

  if (!source || !p) return <DataIntake kind="csv" onLoad={setSource} sample={SAMPLE_CSV} />;

  return (
    <div className="flex flex-col gap-4">
      <CsvBar source={source} csv={csv} onReset={() => setSource(null)} />
      <section aria-label="Options" className="motion-enter flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-border bg-card px-5 py-4">
        <Segmented
          label="Each row as"
          className="w-full sm:w-72"
          value={shape}
          options={[
            { value: "objects", label: "Objects" },
            { value: "arrays", label: "Arrays" },
          ]}
          onChange={setShape}
        />
        <Segmented
          label="Layout"
          className="w-full sm:w-72"
          value={layout}
          options={[
            { value: "pretty", label: "Indented" },
            { value: "rows", label: "One row per line" },
          ]}
          onChange={setLayout}
        />
        <div className="flex items-center gap-2">
          <Switch id="csv-types" checked={types} onCheckedChange={setTypes} />
          <Label htmlFor="csv-types">Numbers and true/false as values</Label>
        </div>
        <p className="w-full text-xs text-muted-foreground">
          {types
            ? "Numbers keep every digit as written. Values with a leading zero, like 01100, stay text, and empty cells become null."
            : "Every cell stays text, in quotes, exactly as in the file."}
        </p>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <section aria-label="Table" className="motion-enter flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <p className="font-semibold">Table</p>
          <TablePreview headers={p.headers} rows={p.rows} limit={100} />
        </section>
        <OutputPanel title="JSON" label="JSON" text={json} file={`${baseName(source.name)}.json`} type="application/json" />
      </div>
    </div>
  );
}
