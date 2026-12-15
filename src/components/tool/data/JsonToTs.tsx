"use client";

import { Download, FileUp } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { decodeText } from "@/lib/data/csv";
import { jsonToTs } from "@/lib/data/json-tools";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { JsonError, parseJson } from "@/lib/text/json";
import { DATA_MAX, fitsAccept, KINDS } from "./DataIntake";

const SAMPLE = `{
  "id": 1041,
  "customer": { "name": "Ana Silva", "email": "ana@example.com" },
  "items": [
    { "title": "Dune", "price": 12.5 },
    { "title": "Emma", "price": 9, "gift": true }
  ],
  "coupon": null,
  "tags": ["new", "priority"]
}`;

export function JsonToTs() {
  const [text, setText] = useState("");
  const [root, setRoot] = useState("Root");
  const [style, setStyle] = useState<"interface" | "type">("interface");
  const [exported, setExported] = useState(true);
  const [fileError, setFileError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const input = useDeferredValue(text);

  const r = useMemo(() => {
    if (!input.trim()) return null;
    try {
      return { ok: true as const, out: jsonToTs(parseJson(input), { root, style, exported }) };
    } catch (e) {
      if (!(e instanceof JsonError)) throw e;
      return { ok: false as const, error: e, line: input.split("\n")[e.line - 1] ?? "" };
    }
  }, [input, root, style, exported]);

  const open = async (f: File | undefined) => {
    setFileError("");
    if (!f) return;
    if (!fitsAccept(f, KINDS.json.accept)) return setFileError(`${f.name} can't be opened here. This tool takes JSON or TXT files.`);
    if (f.size > DATA_MAX) return setFileError(`${f.name} is larger than 50 MB.`);
    setText(decodeText(await f.arrayBuffer()).text);
  };
  useHandoff(([f]) => open(f));

  return (
    <div className="flex flex-col gap-4">
      <div className="motion-enter flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-border bg-card px-5 py-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="ts-root">Name</Label>
          <Input id="ts-root" value={root} spellCheck={false} onChange={(e) => setRoot(e.target.value)} className="h-9 w-40 font-mono text-[13px]" />
        </div>
        <Segmented
          label="Write as"
          className="w-full sm:w-60"
          value={style}
          options={[
            { value: "interface", label: "interface" },
            { value: "type", label: "type" },
          ]}
          onChange={setStyle}
        />
        <div className="flex items-center gap-2">
          <Switch id="ts-export" checked={exported} onCheckedChange={setExported} />
          <Label htmlFor="ts-export">Add export</Label>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Your JSON" className="motion-enter flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="ts-in" className="font-semibold">
              Your JSON
            </label>
            <span className="flex gap-1">
              <input ref={file} type="file" accept=".json,application/json,.txt,text/plain" className="sr-only" tabIndex={-1} aria-label="Open a JSON file" onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ""))} />
              <Button variant="ghost" size="sm" onClick={() => file.current?.click()}>
                <FileUp /> Open file
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setText(SAMPLE)}>
                Try a sample
              </Button>
              <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
                Clear
              </Button>
            </span>
          </div>
          {fileError && (
            <p role="alert" className="text-sm text-destructive">
              {fileError}
            </p>
          )}
          <Textarea id="ts-in" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste JSON here, like a reply from an API." className="min-h-96 font-mono text-[13px]" />
        </section>
        <section aria-label="Result" className="motion-enter flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">TypeScript</p>
            {r?.ok && (
              <span className="flex gap-1">
                <CopyButton text={r.out} label="Copy the types" />
                <Button variant="ghost" size="sm" className="h-7" onClick={() => downloadBlob(new Blob([r.out], { type: "text/plain" }), "types.ts")}>
                  <Download /> .ts
                </Button>
              </span>
            )}
          </div>
          {!r ? (
            <p className="grid min-h-96 place-items-center rounded-lg bg-surface px-6 text-center text-sm text-muted-foreground">The types show here as you paste.</p>
          ) : !r.ok ? (
            <div role="alert" className="flex min-h-96 flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
              <p className="font-semibold text-destructive">
                Line {r.error.line}, column {r.error.column}: {r.error.message}
              </p>
              <pre className="overflow-x-auto rounded-md bg-surface p-3 font-mono text-[13px] text-foreground">
                {r.line.slice(0, 300)}
                {"\n"}
                {" ".repeat(Math.max(0, Math.min(300, r.error.column - 1)))}^
              </pre>
            </div>
          ) : (
            <>
              <pre aria-label="TypeScript types" className="max-h-[36rem] min-h-96 overflow-auto whitespace-pre rounded-lg bg-surface p-4 font-mono text-[13px] leading-relaxed">
                {r.out}
              </pre>
              <p className="text-xs text-muted-foreground">Keys missing from some items get a ?. Values that can be null get | null.</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
