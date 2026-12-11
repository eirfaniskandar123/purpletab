"use client";

import { Download, LoaderCircle, RotateCcw, Scissors } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob, zipFiles } from "@/lib/image/process";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { describePages, everyN, extractParts, parseRanges } from "@/lib/pdf/pages";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, PdfThumb, Progress, usePdfFile } from "./parts";

type Mode = "ranges" | "every" | "each";

const MAX_THUMBS = 300;

export function SplitPdf() {
  const accept = getTool("split-pdf")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState("");
  const [n, setN] = useState("2");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; count: number } | null>(null);
  const [error, setError] = useState("");

  const plan: { parts: number[][] } | { error: string } =
    mode === "each" ? { parts: everyN(pages, 1) } : mode === "every" ? (Number(n) >= 1 ? { parts: everyN(pages, Number(n)) } : { error: "Type a number of pages, like 2" }) : parseRanges(ranges, pages);
  const parts = "parts" in plan ? plan.parts : [];
  /** The file each page goes into, for the colour tags on the thumbnails. */
  const partOf = new Map<number, number>();
  parts.forEach((p, i) => p.forEach((pg) => partOf.has(pg) || partOf.set(pg, i)));

  const reset = () => {
    clear();
    setResult(null);
    setError("");
    setRanges("");
  };

  async function split() {
    if (!file || !parts.length) return;
    setError("");
    setBusy({ done: 0, total: parts.length });
    try {
      const outs = await extractParts(new Uint8Array(await file.arrayBuffer()), parts, (done) => setBusy({ done, total: parts.length }));
      const name = (p: number[]) => `${baseName(file.name)}-pages-${describePages(p).replace(/, /g, "_")}.pdf`;
      if (outs.length === 1) setResult({ blob: pdfBlob(outs[0]), name: name(parts[0]), count: 1 });
      else setResult({ blob: await zipFiles(outs.map((o, i) => ({ name: name(parts[i]), blob: pdfBlob(o) }))), name: `${baseName(file.name)}-split.zip`, count: outs.length });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't split the PDF: ${e.message}` : "Couldn't split the PDF.");
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    return (
      <Done title={result.count === 1 ? "Done. Your PDF is ready." : `Done. ${result.count} PDFs are ready.`} line={`${result.name} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> {result.count === 1 ? "Download PDF" : "Download ZIP"}
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Change pages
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
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to split" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Pages" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold" title={file.name}>
                  {file.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {pages} {pages === 1 ? "page" : "pages"}. The tag on each page shows the file it goes into.
                </p>
              </div>
              <Button variant="ghost" size="sm" disabled={!!busy} onClick={reset}>
                Other PDF
              </Button>
            </div>
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
              {Array.from({ length: Math.min(pages, MAX_THUMBS) }, (_, i) => i + 1).map((pg) => {
                const part = partOf.get(pg);
                return (
                  <li key={pg} className={cn("overflow-hidden rounded-xl border-2 bg-background", part === undefined ? "border-border opacity-45" : "border-foreground")}>
                    <PdfThumb file={file} page={pg} />
                    <span className="flex items-center justify-between px-2 py-1.5 text-xs">
                      Page {pg}
                      {part !== undefined && <span className="rounded bg-foreground px-1.5 font-mono text-[10px] text-background">File {part + 1}</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          <aside aria-label="Split settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="How to split">
              <Segmented
                label="How to split"
                value={mode}
                options={[
                  { value: "ranges", label: "Pick pages" },
                  { value: "every", label: "Every few" },
                  { value: "each", label: "Every page" },
                ]}
                onChange={setMode}
              />
            </Section>
            {mode === "ranges" && (
              <Section title="Pages" hint="Each part becomes its own PDF. Use 8- for page 8 to the end.">
                <Input aria-label="Page ranges" placeholder="1-3, 5, 8-" value={ranges} onChange={(e) => setRanges(e.target.value)} />
              </Section>
            )}
            {mode === "every" && (
              <Section title="Pages in each file">
                <Input aria-label="Pages in each file" type="number" min={1} max={pages} value={n} onChange={(e) => setN(e.target.value)} />
              </Section>
            )}
            <div className="flex flex-col gap-3 border-t border-border p-5">
              <p className="text-sm" aria-live="polite">
                {"error" in plan ? (
                  <span className="text-muted-foreground">{plan.error}</span>
                ) : (
                  <>
                    <b>
                      {parts.length} {parts.length === 1 ? "file" : "files"}
                    </b>
                    <span className="text-muted-foreground">
                      {" "}
                      · {parts.length <= 4 ? parts.map((p) => (p.length === 1 ? `page ${p[0]}` : `pages ${describePages(p)}`)).join("; ") : "one ZIP to download"}
                    </span>
                  </>
                )}
              </p>
              {busy && <Progress label="Splitting…" done={busy.done} total={busy.total} />}
              <Button size="lg" onClick={split} disabled={!!busy || !parts.length}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Scissors />}
                Split PDF
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
