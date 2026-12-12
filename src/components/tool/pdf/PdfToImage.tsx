"use client";

import { Check, Download, Images, LoaderCircle, RotateCcw } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob, zipFiles } from "@/lib/image/process";
import { baseName } from "@/lib/pdf/open";
import { openForRender, renderError, renderPage } from "@/lib/pdf/render";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, PdfThumb, Progress, sortFiles } from "./parts";

type Format = "jpg" | "png";
type Size = "screen" | "standard" | "print";

/** Pixels per inch for each size. PDF pages are measured at 72 per inch. */
const DPI: Record<Size, number> = { screen: 96, standard: 150, print: 300 };
/** Pages shown and converted at most, so big books don't freeze the tab. */
const MAX_PAGES = 300;

const pad = (n: number, total: number) => String(n).padStart(String(total).length, "0");

export function PdfToImage() {
  const accept = getTool("pdf-to-jpg")!.accept!;
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [skipped, setSkipped] = useState<string[]>([]);
  const [format, setFormat] = useState<Format>("jpg");
  const [size, setSize] = useState<Size>("standard");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; count: number } | null>(null);
  const [error, setError] = useState("");

  const addFiles = useCallback((files: File[]) => {
    const { ok, bad } = sortFiles(files);
    if (ok.length > 1) bad.push(`One PDF at a time, so ${ok.length - 1} ${ok.length === 2 ? "was" : "were"} skipped`);
    setSkipped(bad);
    setResult(null);
    setError("");
    const f = ok[0];
    if (!f) return;
    openForRender(f)
      .then((doc) => {
        const n = Math.min(doc.numPages, MAX_PAGES);
        if (doc.numPages > MAX_PAGES) setSkipped((s) => [...s, `Only the first ${MAX_PAGES} pages are shown`]);
        setFile(f);
        setPages(n);
        setPicked(new Set(Array.from({ length: n }, (_, i) => i + 1)));
      })
      .catch((e) => setSkipped((s) => [...s, `${f.name}: ${renderError(e)}`]));
  }, []);
  useHandoff(addFiles);

  const toggle = (n: number) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  const reset = () => {
    setFile(null);
    setPages(0);
    setResult(null);
    setSkipped([]);
    setError("");
  };

  async function convert() {
    if (!file) return;
    setError("");
    const list = [...picked].sort((a, b) => a - b);
    setBusy({ done: 0, total: list.length });
    try {
      const doc = await openForRender(file);
      const mime = format === "jpg" ? "image/jpeg" : "image/png";
      const out: { name: string; blob: Blob }[] = [];
      for (let i = 0; i < list.length; i++) {
        const canvas = await renderPage(doc, list[i], DPI[size] / 72);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, mime, 0.9));
        if (!blob) throw new Error(`page ${list[i]} is too big to draw`);
        out.push({ name: `${baseName(file.name)}-page-${pad(list[i], pages)}.${format}`, blob });
        canvas.width = canvas.height = 0;
        setBusy({ done: i + 1, total: list.length });
      }
      if (out.length === 1) setResult({ blob: out[0].blob, name: out[0].name, count: 1 });
      else setResult({ blob: await zipFiles(out), name: `${baseName(file.name)}-${format}.zip`, count: out.length });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't convert: ${e.message}` : "Couldn't convert.");
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    return (
      <Done title="Done. Your images are ready." icon={<Images aria-hidden="true" className="size-8" />} line={`${result.name} · ${result.count} ${result.count === 1 ? "image" : "images"} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> {result.count === 1 ? "Download image" : "Download ZIP"}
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
        <Dropzone accept={accept} onFiles={addFiles} multiple={false} title="Drop a PDF to turn into images" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Pages" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold" title={file.name}>
                  {file.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {picked.size} of {pages} {pages === 1 ? "page" : "pages"} picked. Click a page to leave it out.
                </p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => setPicked(new Set(Array.from({ length: pages }, (_, i) => i + 1)))}>
                  All
                </Button>
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => setPicked(new Set())}>
                  None
                </Button>
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={reset}>
                  Other PDF
                </Button>
              </div>
            </div>
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => {
                const on = picked.has(n);
                return (
                  <li key={n}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`Page ${n}`}
                      disabled={!!busy}
                      onClick={() => toggle(n)}
                      className={cn(
                        "relative block w-full overflow-hidden rounded-xl border-2 bg-background text-left transition-[border-color,opacity] duration-200",
                        on ? "border-foreground" : "border-border opacity-50 hover:opacity-80",
                      )}
                    >
                      <PdfThumb file={file} page={n} />
                      <span className="flex items-center justify-between px-2 py-1.5 text-xs">
                        Page {n}
                        <span className={cn("grid size-4 place-items-center rounded-sm border", on ? "border-foreground bg-foreground text-background" : "border-input")}>
                          {on && <Check className="size-3" />}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          <aside aria-label="Image settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Format" hint={format === "jpg" ? "Small files. Good for sharing and email." : "Sharp text and lines. Bigger files."}>
              <Segmented
                label="Format"
                value={format}
                options={[
                  { value: "jpg", label: "JPG" },
                  { value: "png", label: "PNG" },
                ]}
                onChange={setFormat}
              />
            </Section>
            <Section title="Size" hint={`${DPI[size]} pixels per inch.${size === "print" ? " Large files." : ""}`}>
              <Segmented
                label="Size"
                value={size}
                options={[
                  { value: "screen", label: "Screen" },
                  { value: "standard", label: "Standard" },
                  { value: "print", label: "Print" },
                ]}
                onChange={setSize}
              />
            </Section>
            <div className="flex flex-col gap-3 border-t border-border p-5">
              {busy && <Progress label="Drawing pages…" done={busy.done} total={busy.total} />}
              <Button size="lg" onClick={convert} disabled={!!busy || picked.size === 0}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Images />}
                Convert {picked.size} {picked.size === 1 ? "page" : "pages"}
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
