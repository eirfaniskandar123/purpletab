"use client";

import { Download, FileUp } from "lucide-react";
import { useDeferredValue, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { decodeText } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { EXTRACT_DEFAULTS, type ExtractOptions, extractLinks, linksToCsv, type Sort } from "@/lib/links/extract";
import { useHandoffText } from "@/lib/store/use-handoff";
import { Card, CopyMain, Field, Note, SPLIT, Toggle } from "./parts";

const ACCEPT = ".html,.htm,.txt,.md,.csv,.json,.xml,.log,text/*,application/json";
const MAX = 20 * 1024 * 1024;

export function LinkExtractor() {
  const [text, setText] = useState("");
  const [o, setO] = useState<ExtractOptions>(EXTRACT_DEFAULTS);
  const [fileError, setFileError] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useHandoffText(setText);
  const input = useDeferredValue(text);
  const { links, total } = extractLinks(input, o);
  const list = links.map((l) => l.url).join("\n");
  const dupes = o.dedupe ? total - links.length : 0;

  const open = async (f: File | undefined) => {
    if (!f) return;
    setFileError("");
    const name = f.name.toLowerCase();
    const okType = /\.(html?|txt|md|csv|json|xml|log)$/.test(name) || f.type.startsWith("text/") || f.type === "application/json";
    if (!okType) return setFileError(`${f.name} isn't a text or web page file. Open an .html, .txt, .md, .csv or .json file.`);
    if (f.size > MAX) return setFileError(`${f.name} is over 20 MB. Open a smaller file.`);
    setText(decodeText(await f.arrayBuffer()).text);
  };

  let lastSite = "";
  return (
    <div className={SPLIT}>
      <Card label="Text or web page">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="lx-in" className="font-semibold">
            Text or web page
          </label>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <FileUp aria-hidden="true" />
              Open a file
            </Button>
            <Button variant="ghost" size="sm" disabled={!text} onClick={() => setText("")}>
              Clear
            </Button>
          </div>
          <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ""))} />
        </div>
        <Textarea
          id="lx-in"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            if (!e.dataTransfer.files.length) return;
            e.preventDefault();
            setDrag(false);
            open(e.dataTransfer.files[0]);
          }}
          placeholder="Paste text, an email or the HTML of a web page. You can also drop a saved web page (.html) or a text file here."
          className={`min-h-56 font-sans text-[14.5px] leading-relaxed ${drag ? "border-ring ring-[3px] ring-ring/20" : ""}`}
        />
        {fileError && <Note tone="warn">{fileError}</Note>}
        <div className="flex flex-col gap-4">
          <Toggle id="lx-dedupe" label="Remove duplicates" checked={o.dedupe} onChange={(dedupe) => setO({ ...o, dedupe })} />
          <Toggle id="lx-clean" label="Clean tracking too" hint="Removes utm_, fbclid and the like, as Link cleaner does. Links that differ only by tracking then count once." checked={o.clean} onChange={(clean) => setO({ ...o, clean })} />
          <Toggle id="lx-emails" label="Include email addresses" checked={o.emails} onChange={(emails) => setO({ ...o, emails })} />
        </div>
        <Field id="lx-only" label="Only links to" note="optional">
          <Input id="lx-only" value={o.only} onChange={(e) => setO({ ...o, only: e.target.value })} placeholder="example.com" autoComplete="off" spellCheck={false} className="text-[15px]" />
        </Field>
      </Card>

      <Card label="Links found">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold" aria-live="polite">
            {links.length} {links.length === 1 ? "link" : "links"}
            {dupes > 0 && <span className="font-normal text-muted-foreground"> · {dupes} {dupes === 1 ? "duplicate" : "duplicates"} removed</span>}
          </h2>
          <Segmented<Sort>
            label="Sort"
            value={o.sort}
            className="w-auto sm:w-72"
            options={[
              { value: "found", label: "As found" },
              { value: "az", label: "A to Z" },
              { value: "site", label: "By site" },
            ]}
            onChange={(sort) => setO({ ...o, sort })}
          />
        </div>
        {links.length ? (
          <ul aria-label="Links" className="flex max-h-[32rem] flex-col overflow-auto rounded-xl border border-border">
            {links.map((l, i) => {
              const head = o.sort === "site" && l.site !== lastSite ? (lastSite = l.site) : "";
              return (
                <li key={`${l.url}-${i}`} className="border-t border-border first:border-t-0">
                  {head && <p className="bg-surface px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{head}</p>}
                  <div className="flex items-start gap-3 px-3 py-2">
                    <code className="min-w-0 flex-1 font-mono text-[13px] wrap-anywhere">{l.url}</code>
                    {l.count > 1 && <span className="shrink-0 font-mono text-xs text-muted-foreground" title={`Found ${l.count} times`}>×{l.count}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{input.trim() ? "No links found." : "The links show here as you paste."}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <CopyMain text={list} label="Copy all" />
          <Button variant="outline" size="lg" disabled={!links.length} onClick={() => downloadBlob(new Blob([`${list}\n`], { type: "text/plain;charset=utf-8" }), "links.txt")}>
            <Download aria-hidden="true" />
            .txt
          </Button>
          <Button variant="outline" size="lg" disabled={!links.length} onClick={() => downloadBlob(new Blob([linksToCsv(links)], { type: "text/csv;charset=utf-8" }), "links.csv")}>
            <Download aria-hidden="true" />
            .csv
          </Button>
        </div>
      </Card>
    </div>
  );
}
