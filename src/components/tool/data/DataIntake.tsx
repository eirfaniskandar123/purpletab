"use client";

import { useState } from "react";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { decodeText } from "@/lib/data/csv";
import { useHandoff } from "@/lib/store/use-handoff";

export interface DataSource {
  text: string;
  name: string;
  encoding: string;
  /** Size in bytes, or 0 for pasted text. */
  size: number;
}

export const DATA_MAX = 50 * 1024 * 1024;

export const KINDS = {
  csv: {
    accept: [".csv", ".tsv", ".txt", "text/csv", "text/plain", "text/tab-separated-values", "application/vnd.ms-excel"],
    title: "Drop a CSV file",
    hint: "CSV, TSV or TXT · one file, up to 50 MB · or paste below",
    paste: "Or paste rows from a spreadsheet or a CSV file",
    noun: ["a CSV file", "CSV files"] as [string, string],
  },
  json: {
    accept: [".json", ".geojson", ".txt", "application/json", "text/plain", "application/geo+json"],
    title: "Drop a JSON file",
    hint: "JSON or TXT · one file, up to 50 MB · or paste below",
    paste: "Or paste JSON",
    noun: ["a JSON file", "JSON files"] as [string, string],
  },
};

const extOf = (name: string) => (name.includes(".") ? `.${name.split(".").pop()!.toLowerCase()}` : "");

/** True when the file's extension or type is in the list. Many CSVs arrive with an empty or odd type. */
export function fitsAccept(file: File, accept: string[]) {
  return accept.includes(extOf(file.name)) || (!!file.type && accept.includes(file.type));
}

/** Drop a file or paste text. Calls `onLoad` with the text, read as UTF-8 or Windows-1252. */
export function DataIntake({ kind, onLoad, sample }: { kind: keyof typeof KINDS; onLoad: (s: DataSource) => void; sample: { name: string; text: string } }) {
  const k = KINDS[kind];
  const [error, setError] = useState("");
  const [pasted, setPasted] = useState("");

  const open = async (files: File[]) => {
    const f = files[0];
    setError("");
    if (files.length > 1) return setError("Drop one file at a time.");
    if (/\.(xlsx|xlsm|xls|ods|numbers)$/i.test(f.name))
      return setError(`${f.name} is a spreadsheet workbook, not a CSV. In your spreadsheet app, choose File, then Save as or Download, then CSV, and drop that file here.`);
    if (!fitsAccept(f, k.accept)) return setError(`${f.name} can't be opened here. This tool takes ${k.hint.split(" · ")[0]} files.`);
    if (f.size > DATA_MAX) return setError(`${f.name} is larger than 50 MB.`);
    const { text, encoding } = decodeText(await f.arrayBuffer());
    onLoad({ text, name: f.name, encoding, size: f.size });
  };
  useHandoff(open);

  return (
    <div className="motion-enter flex flex-col gap-4">
      <Dropzone accept={k.accept} onFiles={open} multiple={false} title={k.title} noun={k.noun} hint={k.hint} />
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <section aria-label="Paste data" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="data-paste" className="font-semibold">
            {k.paste}
          </label>
          <Button variant="ghost" size="sm" onClick={() => onLoad({ text: sample.text, name: sample.name, encoding: "UTF-8", size: 0 })}>
            Try a sample
          </Button>
        </div>
        <Textarea id="data-paste" spellCheck={false} value={pasted} onChange={(e) => setPasted(e.target.value)} className="min-h-32 font-mono text-[13px]" />
        <Button variant="outline" className="self-start" disabled={!pasted.trim()} onClick={() => onLoad({ text: pasted, name: kind === "csv" ? "pasted.csv" : "pasted.json", encoding: "UTF-8", size: 0 })}>
          Use pasted text
        </Button>
      </section>
    </div>
  );
}
