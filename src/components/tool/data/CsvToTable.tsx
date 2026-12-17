"use client";

import { Check, Copy, FileUp } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Card, Field, Toggle } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { decodeText } from "@/lib/data/csv";
import { buildTable, type Decimals, delimiterName, type Look, splitCaption, type TableFormat, type TableOptions, tableText, toTabs, toWordHtml } from "@/lib/data/table";
import { useHandoffText } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";

const SAMPLE = [
  "Measure,Control (n = 42),Treatment (n = 45),Difference,p",
  "Age (years),34.218,33.874,-0.344,0.812",
  "Sleep (hours),6.412,7.105,0.693,0.004",
  "Stress score,21.733,17.29,-4.443,0.0003",
  "Steps per day,6812.4,8120.95,1308.55,0.021",
].join("\n");

const FORMAT_NAMES: Record<TableFormat, string> = { word: "Word", latex: "LaTeX", md: "Markdown", html: "HTML" };
const COPY_LABEL: Record<TableFormat, string> = { word: "Copy for Word", latex: "Copy LaTeX", md: "Copy Markdown", html: "Copy HTML" };
const HOW: Record<TableFormat, string> = {
  word: "Paste into Word or Google Docs and it arrives as a real table, lines and all.",
  latex: "Uses booktabs for clean lines. Paste it into Overleaf or your .tex file.",
  md: "For GitHub, Notion, Obsidian and most Markdown editors.",
  html: "Plain HTML with no styles, ready for a web page or a CMS.",
};
const DECIMALS: { value: string; label: string }[] = [
  { value: "keep", label: "As typed" },
  { value: "0", label: "0" },
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
];

async function copyRich(html: string, text: string) {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      return true;
    } catch {
      /* falls back below */
    }
  }
  // Older browsers: copy the table from a hidden copy on the page, so the formatting still goes along.
  const box = document.createElement("div");
  box.innerHTML = html;
  box.style.cssText = "position:fixed;left:-9999px;top:0";
  document.body.append(box);
  const range = document.createRange();
  range.selectNodeContents(box);
  const sel = getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  const ok = document.execCommand("copy");
  sel?.removeAllRanges();
  box.remove();
  return ok;
}

export function CsvToTable() {
  const [text, setText] = useState(SAMPLE);
  const [caption, setCaption] = useState("Table 1. Outcomes after eight weeks");
  const [note, setNote] = useState("Values are means. p values from Welch's t test.");
  const [look, setLook] = useState<Look>("three");
  const [decimals, setDecimals] = useState<Decimals>(2);
  const [apa, setApa] = useState(true);
  const [thousands, setThousands] = useState(true);
  const [header, setHeader] = useState(true);
  const [format, setFormat] = useState<TableFormat>("word");
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(undefined);
  useHandoffText(setText);

  const options: TableOptions = { header, decimals, apa, thousands, look, caption, note };
  const model = useMemo(() => buildTable(text, options), [text, header, decimals, apa, thousands, look, caption, note]); // eslint-disable-line react-hooks/exhaustive-deps
  const code = format === "word" ? "" : tableText(model, options, format);
  const [label, title] = splitCaption(caption);
  const lines = format === "md" ? "plain" : look;

  const open = async (f: File | undefined) => {
    if (f) setText(decodeText(await f.arrayBuffer()).text);
  };
  const copy = async () => {
    const ok = format === "word" ? await copyRich(toWordHtml(model, options), toTabs(model)) : await navigator.clipboard.writeText(code).then(() => true, () => false);
    setCopied(ok ? "ok" : "fail");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(""), 2200);
  };

  const cellBorder = (j: number, row: number, last: boolean, head: boolean) =>
    cn(
      "px-2.5 py-1 whitespace-nowrap",
      model.numeric[j] ? "text-right tabular-nums" : "text-left",
      lines === "grid" && "border border-[#222]",
      lines === "three" && head && "border-t-[1.5px] border-b border-[#222]",
      lines === "three" && !head && last && "border-b-[1.5px] border-[#222]",
      lines === "three" && !head && row === 0 && !model.head.length && "border-t-[1.5px] border-[#222]",
    );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Card label="Your data">
        <Field
          id="ct-in"
          label="Your data"
          note="CSV, or cells pasted from Excel"
          aside={
            <>
              <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" tabIndex={-1} onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ""))} />
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => fileRef.current?.click()}>
                <FileUp /> Open a file
              </Button>
            </>
          }
          hint={model.width ? `${model.rows.length} rows and ${model.width} columns, split by ${delimiterName(model.delimiter)}s. Number columns line up on the right.` : "Paste some data to start."}
        >
          <Textarea id="ct-in" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} className="min-h-40 font-mono text-[13px]" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ct-cap" label="Title" hint="Start with Table 1. to get an APA label.">
            <Input id="ct-cap" value={caption} onChange={(e) => setCaption(e.target.value)} />
          </Field>
          <Field id="ct-note" label="Note">
            <Input id="ct-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <Field label="Lines">
          <Segmented<Look>
            className="[&>button]:whitespace-nowrap"
            label="Lines"
            value={look}
            options={[
              { value: "three", label: "Three lines (APA)" },
              { value: "grid", label: "All lines" },
              { value: "plain", label: "No lines" },
            ]}
            onChange={setLook}
          />
        </Field>
        <Field label="Decimal places">
          <Segmented className="[&>button]:whitespace-nowrap" label="Decimal places" value={String(decimals)} options={DECIMALS} onChange={(v) => setDecimals(v === "keep" ? "keep" : (Number(v) as Decimals))} />
        </Field>
        <div className="flex flex-col gap-3">
          <Toggle id="ct-apa" label="Write p values the APA way (.004, < .001)" checked={apa} onChange={setApa} />
          <Toggle id="ct-th" label="Thousands separators (8,121)" checked={thousands} onChange={setThousands} />
          <Toggle id="ct-head" label="First row is the header" checked={header} onChange={setHeader} />
        </div>
      </Card>

      <Card label="Your table">
        <Field label="Copy as">
          <Segmented<TableFormat> className="[&>button]:whitespace-nowrap" label="Copy as" value={format} options={(Object.keys(FORMAT_NAMES) as TableFormat[]).map((f) => ({ value: f, label: FORMAT_NAMES[f] }))} onChange={setFormat} />
        </Field>
        <figure aria-label="Preview" className="overflow-x-auto rounded-xl border border-border bg-white px-5 py-6 font-serif text-[15px] text-[#111] shadow-sm">
          {model.width ? (
            <>
              {(label || title) && (
                <figcaption className="mb-2">
                  {label && <b className="block">{label}</b>}
                  {title && <i>{title}</i>}
                </figcaption>
              )}
              <table className="border-collapse">
                {model.head.length > 0 && (
                  <thead>
                    <tr>
                      {model.head.map((c, j) => (
                        <th key={j} className={cn(cellBorder(j, -1, false, true), format === "md" ? "font-bold" : "font-normal")}>
                          {model.italic[j] ? <i>{c}</i> : c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody>
                  {model.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j} className={cellBorder(j, i, i === model.rows.length - 1, false)}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {note && (
                <p className="mt-2 text-[13px]">
                  <i>Note.</i> {note}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-[#666]">Your table shows here.</p>
          )}
        </figure>
        {format !== "word" && (
          <Field label={FORMAT_NAMES[format]}>
            <pre aria-label={`The table as ${FORMAT_NAMES[format]}`} className="max-h-72 overflow-auto rounded-xl border border-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre">
              {code}
            </pre>
          </Field>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button size="lg" onClick={copy} disabled={!model.width}>
            {copied === "ok" ? <Check /> : <Copy />} {copied === "ok" ? "Copied" : COPY_LABEL[format]}
          </Button>
          <p role="status" className={cn("text-sm", copied === "fail" ? "text-destructive" : "text-muted-foreground")}>
            {copied === "fail" ? "Your browser blocked copying. Try again, or pick another format." : HOW[format]}
          </p>
        </div>
      </Card>
    </div>
  );
}
