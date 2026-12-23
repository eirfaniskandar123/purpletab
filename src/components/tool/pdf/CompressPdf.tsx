"use client";

import { Download, FileDown, LoaderCircle, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob, zipFiles } from "@/lib/image/process";
import { stagger } from "@/lib/motion";
import { compressPdf, type Level } from "@/lib/pdf/compress";
import { baseName, pdfBlob, PdfOpenError } from "@/lib/pdf/open";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, PdfThumb, Progress, RemoveButton, sortFiles } from "./parts";

const MAX_FILES = 20;

const HINTS: Record<Level, string> = {
  strong: "Smallest file. Pictures look softer when you zoom in.",
  balanced: "Much smaller, and pictures still look sharp on screen.",
  light: "A little smaller. Best for printing.",
};

interface Item {
  id: string;
  file: File;
}

interface Out {
  name: string;
  before: number;
  /** null when the PDF couldn't be made smaller. */
  blob: Blob | null;
  note?: string;
}

const outName = (name: string) => `${baseName(name)}-compressed.pdf`;

export function CompressPdf() {
  const accept = getTool("compress-pdf")!.accept!;
  const [items, setItems] = useState<Item[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [level, setLevel] = useState<Level>("balanced");
  const [busy, setBusy] = useState<{ done: number; total: number; label: string } | null>(null);
  const [results, setResults] = useState<Out[] | null>(null);
  const [error, setError] = useState("");
  const count = useRef(0);
  useEffect(() => {
    count.current = items.length;
  }, [items.length]);

  const addFiles = useCallback((files: File[]) => {
    const { ok, bad } = sortFiles(files);
    const room = Math.max(0, MAX_FILES - count.current);
    if (ok.length > room) bad.push(`Up to ${MAX_FILES} files at once, so ${ok.length - room} were skipped`);
    const next = ok.slice(0, room).map((file) => ({ id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`, file }));
    count.current += next.length;
    setSkipped(bad);
    setResults(null);
    setItems((prev) => [...prev, ...next]);
  }, []);
  useHandoff(addFiles);

  const reset = () => {
    setItems([]);
    setResults(null);
    setSkipped([]);
    setError("");
  };

  async function run() {
    setError("");
    const out: Out[] = [];
    try {
      for (let i = 0; i < items.length; i++) {
        const { file } = items[i];
        const label = items.length > 1 ? `File ${i + 1} of ${items.length}: shrinking pictures…` : "Shrinking pictures…";
        setBusy({ done: 0, total: 1, label });
        try {
          const r = await compressPdf(new Uint8Array(await file.arrayBuffer()), level, { onProgress: (done, total) => setBusy({ done, total, label }) });
          if (r.bytes.length < file.size * 0.97) out.push({ name: outName(file.name), before: file.size, blob: pdfBlob(r.bytes) });
          else out.push({ name: file.name, before: file.size, blob: null, note: r.images ? "Already as small as it gets at this level" : "No pictures to shrink. Text-only PDFs are already small" });
        } catch (e) {
          out.push({ name: file.name, before: file.size, blob: null, note: e instanceof PdfOpenError ? `Skipped: ${e.message}` : "Couldn't read this PDF" });
        }
      }
      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? `Couldn't compress: ${e.message}` : "Couldn't compress.");
    } finally {
      setBusy(null);
    }
  }

  if (results) {
    const made = results.filter((r): r is Out & { blob: Blob } => !!r.blob);
    const before = made.reduce((n, r) => n + r.before, 0);
    const after = made.reduce((n, r) => n + r.blob.size, 0);
    return (
      <Done
        title={made.length ? `Done. ${Math.round((1 - after / before) * 100)}% smaller.` : "These PDFs are already small."}
        line={
          <ul className="flex flex-col gap-1 text-sm">
            {results.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-center gap-x-2">
                <span className="font-medium text-foreground">{r.name}</span>
                {r.blob ? (
                  <span>
                    {formatBytes(r.before)} → {formatBytes(r.blob.size)}
                  </span>
                ) : (
                  <span>{r.note}</span>
                )}
              </li>
            ))}
          </ul>
        }
      >
        {made.length === 1 && (
          <Button size="lg" onClick={() => downloadBlob(made[0].blob, made[0].name)}>
            <Download /> Download PDF
          </Button>
        )}
        {made.length > 1 && (
          <Button size="lg" onClick={async () => downloadBlob(await zipFiles(made.map((r) => ({ name: r.name, blob: r.blob }))), "compressed-pdfs.zip")}>
            <Download /> Download all (ZIP)
          </Button>
        )}
        <Button size="lg" variant="outline" onClick={() => setResults(null)}>
          Try another level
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
      {items.length === 0 ? (
        <Dropzone accept={accept} onFiles={addFiles} title="Drop PDFs to make them smaller" noun={["a PDF", "PDFs"]} hint={`PDF · up to ${MAX_FILES} files, 50 MB each · or paste with Ctrl + V`} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Files" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">
                {items.length} {items.length === 1 ? "file" : "files"} · {formatBytes(items.reduce((n, it) => n + it.file.size, 0))}
              </p>
              <Button variant="ghost" onClick={reset} disabled={!!busy}>
                Clear all
              </Button>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
              {items.map((it, i) => (
                <li key={it.id} style={stagger(i)} className="motion-pop overflow-hidden rounded-xl border border-border bg-background">
                  <div className="relative">
                    <PdfThumb file={it.file} />
                    <RemoveButton label={`Remove ${it.file.name}`} disabled={!!busy} onClick={() => setItems((all) => all.filter((x) => x.id !== it.id))} />
                  </div>
                  <div className="px-2 py-2">
                    <span className="block truncate text-xs" title={it.file.name}>
                      {it.file.name}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">{formatBytes(it.file.size)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <Dropzone accept={accept} onFiles={addFiles} compact />
          </section>

          <aside aria-label="Compress settings" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="How small" hint={HINTS[level]}>
              <Segmented
                label="How small"
                value={level}
                options={[
                  { value: "strong", label: "Smallest" },
                  { value: "balanced", label: "Balanced" },
                  { value: "light", label: "Light" },
                ]}
                onChange={setLevel}
              />
            </Section>
            <Section title="What changes" hint="Only the pictures get smaller. Text stays sharp and you can still select and search it." />
            <div className="flex flex-col gap-3 border-t border-border p-5">
              {busy && <Progress label={busy.label} done={busy.done} total={busy.total} />}
              <Button size="lg" onClick={run} disabled={!!busy}>
                {busy ? <LoaderCircle className="animate-spin" /> : <FileDown />}
                Compress {items.length === 1 ? "PDF" : `${items.length} PDFs`}
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
