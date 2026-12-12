"use client";

import { ArrowDown, ArrowUp, Combine, Download, LoaderCircle, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/image/process";
import { stagger } from "@/lib/motion";
import { mergePdfs } from "@/lib/pdf/merge";
import { openPdf, pdfBlob, PdfOpenError } from "@/lib/pdf/open";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, PdfThumb, Progress, RemoveButton, sortFiles } from "./parts";

const MAX_FILES = 50;

interface Item {
  id: string;
  file: File;
  pages?: number;
}

export function MergePdf() {
  const accept = getTool("merge-pdf")!.accept!;
  const [items, setItems] = useState<Item[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; pages: number } | null>(null);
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
    setResult(null);
    setItems((prev) => [...prev, ...next]);
    for (const it of next) {
      it.file
        .arrayBuffer()
        .then((buf) => openPdf(new Uint8Array(buf)))
        .then((doc) => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, pages: doc.getPageCount() } : x))))
        .catch((e) => {
          setSkipped((s) => [...s, `${it.file.name}: ${e instanceof PdfOpenError ? e.message : "couldn't read this file"}`]);
          setItems((all) => all.filter((x) => x.id !== it.id));
        });
    }
  }, []);
  useHandoff(addFiles);

  const move = (i: number, d: -1 | 1) =>
    setItems((all) => {
      const j = i + d;
      if (j < 0 || j >= all.length) return all;
      const next = all.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const reset = () => {
    setItems([]);
    setResult(null);
    setSkipped([]);
    setError("");
  };

  const pages = items.reduce((n, it) => n + (it.pages ?? 0), 0);
  const ready = items.length >= 2 && items.every((it) => it.pages);

  async function merge() {
    setError("");
    setBusy({ done: 0, total: items.length });
    try {
      const files = await Promise.all(items.map(async (it) => new Uint8Array(await it.file.arrayBuffer())));
      const out = await mergePdfs(files, (done) => setBusy({ done, total: items.length }));
      setResult({ blob: pdfBlob(out), pages });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't merge the PDFs: ${e.message}` : "Couldn't merge the PDFs.");
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    return (
      <Done title="Done. Your PDF is ready." line={`merged.pdf · ${result.pages} ${result.pages === 1 ? "page" : "pages"} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, "merged.pdf")}>
          <Download /> Download PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Change order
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
        <Dropzone accept={accept} onFiles={addFiles} title="Drop PDFs to merge" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Files" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {items.length} {items.length === 1 ? "file" : "files"}
                </p>
                <p className="text-sm text-muted-foreground">Merged in this order. Use the arrows to move a file.</p>
              </div>
              <Button variant="ghost" onClick={reset} disabled={!!busy}>
                Clear all
              </Button>
            </div>
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
              {items.map((it, i) => (
                <li key={it.id} style={stagger(i)} className="motion-pop overflow-hidden rounded-xl border border-border bg-background">
                  <div className="relative">
                    <PdfThumb file={it.file} />
                    <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-primary font-mono text-[11px] font-semibold text-primary-foreground">{i + 1}</span>
                    <RemoveButton label={`Remove ${it.file.name}`} disabled={!!busy} onClick={() => setItems((all) => all.filter((x) => x.id !== it.id))} />
                  </div>
                  <div className="flex items-center gap-1 px-2 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs" title={it.file.name}>
                        {it.file.name}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {it.pages ? `${it.pages} ${it.pages === 1 ? "page" : "pages"}` : "Reading…"} · {formatBytes(it.file.size)}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Move ${it.file.name} earlier`}
                      disabled={i === 0 || !!busy}
                      onClick={() => move(i, -1)}
                      className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${it.file.name} later`}
                      disabled={i === items.length - 1 || !!busy}
                      onClick={() => move(i, 1)}
                      className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowDown className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            <Dropzone accept={accept} onFiles={addFiles} compact />
          </section>

          <aside aria-label="Merge" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-2xl border border-border bg-card p-5">
            <p className="font-semibold">
              {pages} {pages === 1 ? "page" : "pages"} in total
            </p>
            <p className="text-sm text-muted-foreground">
              {items.length < 2 ? "Add one more PDF to merge." : "Pages keep their size, text and links."}
            </p>
            {busy && <Progress label="Merging…" done={busy.done} total={busy.total} />}
            <Button size="lg" onClick={merge} disabled={!!busy || !ready}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Combine />}
              Merge PDFs
            </Button>
            <LocalNote />
          </aside>
        </div>
      )}
    </div>
  );
}
