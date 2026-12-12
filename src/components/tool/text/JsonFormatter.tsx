"use client";

import { Download } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import { useHandoffText } from "@/lib/store/use-handoff";
import { duplicateKeys, formatJson, JsonError, jsonSummary, parseJson } from "@/lib/text/json";

type Indent = "2" | "4" | "tab" | "min";

const SAMPLE = '{"name":"PurpleTab","tools":["Word counter","JSON formatter"],"free":true,"version":1.0}';

export function JsonFormatter() {
  const [text, setText] = useState("");
  useHandoffText(setText);
  const [indent, setIndent] = useState<Indent>("2");
  const [sortKeys, setSortKeys] = useState(false);
  const input = useDeferredValue(text);

  const r = useMemo(() => {
    if (!input.trim()) return null;
    try {
      const node = parseJson(input);
      const out = formatJson(node, { indent: indent === "min" ? 0 : indent === "tab" ? "tab" : Number(indent), sortKeys });
      return { ok: true as const, out, dupes: duplicateKeys(node), ...jsonSummary(node) };
    } catch (e) {
      if (!(e instanceof JsonError)) throw e;
      const line = input.split("\n")[e.line - 1] ?? "";
      return { ok: false as const, error: e, line };
    }
  }, [input, indent, sortKeys]);

  return (
    <div className="flex flex-col gap-4">
      <div className="motion-enter flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-border bg-card px-5 py-3">
        <Segmented
          label="Layout"
          className="w-full sm:w-[26rem]"
          value={indent}
          options={[
            { value: "2", label: "2 spaces" },
            { value: "4", label: "4 spaces" },
            { value: "tab", label: "Tabs" },
            { value: "min", label: "One line" },
          ]}
          onChange={setIndent}
        />
        <div className="flex items-center gap-2">
          <Switch id="json-sort" checked={sortKeys} onCheckedChange={setSortKeys} />
          <Label htmlFor="json-sort">Sort keys A to Z</Label>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Your JSON" className="motion-enter flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="json-in" className="font-semibold">
              Your JSON
            </label>
            <span className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setText(SAMPLE)}>
                Try a sample
              </Button>
              <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
                Clear
              </Button>
            </span>
          </div>
          <Textarea id="json-in" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste JSON here." className="min-h-96 text-[13px]" />
        </section>
        <section aria-label="Result" className="motion-enter flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">Result</p>
            {r?.ok && (
              <span className="flex gap-1">
                <CopyButton text={r.out} label="Copy the JSON" />
                <Button variant="ghost" size="sm" className="h-7" onClick={() => downloadBlob(new Blob([r.out], { type: "application/json" }), "formatted.json")}>
                  <Download /> .json
                </Button>
              </span>
            )}
          </div>
          {!r ? (
            <p className="grid min-h-96 place-items-center rounded-lg bg-surface text-sm text-muted-foreground">The formatted JSON shows here.</p>
          ) : !r.ok ? (
            <div role="alert" className="flex min-h-96 flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
              <p className="font-semibold text-destructive">
                Line {r.error.line}, column {r.error.column}: {r.error.message}
              </p>
              <pre className="overflow-x-auto rounded-md bg-surface p-3 font-mono text-[13px] text-foreground">
                {r.line}
                {"\n"}
                {" ".repeat(Math.max(0, r.error.column - 1))}^
              </pre>
            </div>
          ) : (
            <>
              <pre aria-label="Formatted JSON" className="max-h-[36rem] min-h-96 overflow-auto whitespace-pre rounded-lg bg-surface p-4 font-mono text-[13px] leading-relaxed text-foreground">
                {r.out}
              </pre>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                Valid JSON · {r.values.toLocaleString("en")} values · {r.depth} {r.depth === 1 ? "level" : "levels"} deep
                {r.dupes.length > 0 && <span className="text-foreground"> · Repeated keys: {r.dupes.join(", ")}. Most apps keep only the last one.</span>}
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
