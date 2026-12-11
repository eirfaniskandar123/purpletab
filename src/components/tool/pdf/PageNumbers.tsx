"use client";

import { Download, Hash, LoaderCircle, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import { addPageNumbers, type Corner, hexToRgb, type NumberFormat, numberText, type NumberOptions } from "@/lib/pdf/marks";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, MarkPreview, Notes, usePdfFile } from "./parts";

const CORNERS: { value: Corner; label: string }[] = [
  { value: "top-left", label: "Top left" },
  { value: "top-center", label: "Top middle" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom middle" },
  { value: "bottom-right", label: "Bottom right" },
];
const SIZES = { small: 9, medium: 11, large: 14 };

export function PageNumbers() {
  const accept = getTool("add-page-numbers")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [position, setPosition] = useState<Corner>("bottom-center");
  const [format, setFormat] = useState<NumberFormat>("n");
  const [start, setStart] = useState("1");
  const [skipFirst, setSkipFirst] = useState(false);
  const [size, setSize] = useState<keyof typeof SIZES>("medium");
  const [colour, setColour] = useState("#1f2328");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const [error, setError] = useState("");

  const first = Math.max(0, Math.floor(Number(start) || 0));
  const options: NumberOptions = { position, format, start: first, skipFirst, size: SIZES[size], color: hexToRgb(colour) };
  const numbered = skipFirst ? pages - 1 : pages;
  const previewPage = skipFirst && pages > 1 ? 2 : 1;

  const reset = () => {
    clear();
    setResult(null);
    setError("");
  };

  async function run() {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const out = await addPageNumbers(new Uint8Array(await file.arrayBuffer()), options);
      setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-numbered.pdf` });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't add the numbers: ${e.message}` : "Couldn't add the numbers.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done title="Done. Your pages are numbered." line={`${result.name} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Change settings
        </Button>
        <Button size="lg" variant="ghost" onClick={reset}>
          <RotateCcw /> Start over
        </Button>
      </Done>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!file ? (
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to number its pages" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Preview" className="motion-enter flex min-w-0 flex-[999_1_420px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 truncate font-semibold" title={file.name}>
                {file.name} · {pages} {pages === 1 ? "page" : "pages"}
              </p>
              <Button variant="ghost" size="sm" disabled={busy} onClick={reset}>
                Other PDF
              </Button>
            </div>
            <div className="mx-auto w-full max-w-sm">
              <MarkPreview
                file={file}
                page={previewPage}
                label="The page with its number"
                settings={JSON.stringify(options)}
                make={(one) => addPageNumbers(one, { ...options, skipFirst: false, total: first + numbered - 1 })}
              />
            </div>
          </section>

          <aside aria-label="Number settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Position">
              <div role="group" aria-label="Position" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {CORNERS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={position === c.value}
                    aria-label={c.label}
                    onClick={() => setPosition(c.value)}
                    className={cn("grid h-9 place-items-center rounded-md px-1 text-[11.5px] leading-tight transition-colors", position === c.value ? "bg-background font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}
                  >
                    <span aria-hidden="true">{c.label}</span>
                  </button>
                ))}
              </div>
            </Section>
            <Section title="Format">
              <SelectMenu
                label="Format"
                value={format}
                onChange={setFormat}
                className="w-full"
                items={(["n", "page-n", "page-n-of", "n-of"] as NumberFormat[]).map((f) => ({ value: f, label: numberText(f, first, first + Math.max(0, numbered - 1)) }))}
              />
            </Section>
            <Section title="Numbers">
              <div className="flex items-center gap-3">
                <Label htmlFor="start" className="shrink-0">
                  Start at
                </Label>
                <Input id="start" type="number" min={0} value={start} onChange={(e) => setStart(e.target.value)} className="w-24" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex flex-col gap-0.5">
                  <Label htmlFor="skip-first">Leave out the first page</Label>
                  <span className="text-xs text-muted-foreground">For a cover page. Numbering starts on page 2.</span>
                </span>
                <Switch id="skip-first" checked={skipFirst} onCheckedChange={setSkipFirst} disabled={pages < 2} />
              </div>
            </Section>
            <Section title="Look">
              <Segmented
                label="Text size"
                value={size}
                options={[
                  { value: "small", label: "Small" },
                  { value: "medium", label: "Medium" },
                  { value: "large", label: "Large" },
                ]}
                onChange={setSize}
              />
              <ColourField label="Number colour" value={colour} onChange={setColour} />
            </Section>
            <div className="flex flex-col gap-3 border-t border-border p-5">
              <Button size="lg" onClick={run} disabled={busy}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Hash />}
                Add page numbers
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
