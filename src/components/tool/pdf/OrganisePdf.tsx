"use client";

import { ArrowLeft, ArrowRight, Download, LayoutGrid, LoaderCircle, RotateCcw, RotateCw, Trash2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/image/process";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { organisePages, type PagePlan } from "@/lib/pdf/pages";
import { formatBytes } from "@/lib/utils";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, PdfThumb, usePdfFile } from "./parts";

const MAX_PAGES = 300;

const iconBtn =
  "grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

export function OrganisePdf() {
  const accept = getTool("organize-pdf")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [plan, setPlan] = useState<PagePlan[]>([]);
  const [history, setHistory] = useState<PagePlan[][]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; count: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setPlan(Array.from({ length: Math.min(pages, MAX_PAGES) }, (_, i) => ({ from: i, turn: 0 })));
    setHistory([]);
  }, [file, pages]);

  const change = (next: PagePlan[]) => {
    setHistory((h) => [...h.slice(-30), plan]);
    setPlan(next);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= plan.length) return;
    const next = plan.slice();
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  };
  const turn = (i: number, deg: number) => change(plan.map((p, k) => (k === i ? { ...p, turn: p.turn + deg } : p)));
  const remove = (i: number) => change(plan.filter((_, k) => k !== i));
  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setPlan(prev);
    setHistory((h) => h.slice(0, -1));
  };

  const reset = () => {
    clear();
    setResult(null);
    setError("");
  };

  async function save() {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const out = await organisePages(new Uint8Array(await file.arrayBuffer()), plan);
      setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-organised.pdf`, count: plan.length });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't save the PDF: ${e.message}` : "Couldn't save the PDF.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done title="Done. Your PDF is ready." line={`${result.name} · ${result.count} ${result.count === 1 ? "page" : "pages"} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Keep editing
        </Button>
        <Button size="lg" variant="ghost" onClick={reset}>
          <RotateCcw /> Start over
        </Button>
      </Done>
    );
  }

  const changed = plan.length !== pages || plan.some((p, i) => p.from !== i || p.turn % 360 !== 0);

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={pages > MAX_PAGES ? [...skipped, `Only the first ${MAX_PAGES} pages can be organised here`] : skipped} error={error} />
      {!file ? (
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to organise its pages" noun={["a PDF", "PDFs"]} />
      ) : (
        <section aria-label="Pages" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-semibold" title={file.name}>
                {file.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {plan.length} of {pages} {pages === 1 ? "page" : "pages"}. Turn, move or delete pages, then save.
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" disabled={busy || !plan.length} onClick={() => change(plan.map((p) => ({ ...p, turn: p.turn + 90 })))}>
                <RotateCw /> Turn all
              </Button>
              <Button variant="ghost" size="sm" disabled={busy || !history.length} onClick={undo}>
                <Undo2 /> Undo
              </Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={reset}>
                Other PDF
              </Button>
            </div>
          </div>
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {plan.map((p, i) => (
              <li key={`${p.from}-${i}`} className="overflow-hidden rounded-xl border border-border bg-background">
                <div className="relative">
                  <PdfThumb file={file} page={p.from + 1} turn={p.turn} />
                  <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 font-mono text-[11px] font-semibold text-primary-foreground">
                    {i + 1}
                    {p.from !== i && <span className="font-normal opacity-75"> · was {p.from + 1}</span>}
                  </span>
                </div>
                <div className="border-t border-border px-1 py-1.5">
                  <span className="flex justify-between">
                    <button type="button" className={iconBtn} aria-label={`Move page ${i + 1} earlier`} disabled={busy || i === 0} onClick={() => move(i, -1)}>
                      <ArrowLeft className="size-4" />
                    </button>
                    <button type="button" className={iconBtn} aria-label={`Move page ${i + 1} later`} disabled={busy || i === plan.length - 1} onClick={() => move(i, 1)}>
                      <ArrowRight className="size-4" />
                    </button>
                    <button type="button" className={iconBtn} aria-label={`Turn page ${i + 1} left`} disabled={busy} onClick={() => turn(i, -90)}>
                      <RotateCcw className="size-4" />
                    </button>
                    <button type="button" className={iconBtn} aria-label={`Turn page ${i + 1} right`} disabled={busy} onClick={() => turn(i, 90)}>
                      <RotateCw className="size-4" />
                    </button>
                    <button type="button" className={iconBtn} aria-label={`Delete page ${i + 1}`} disabled={busy || plan.length === 1} onClick={() => remove(i)}>
                      <Trash2 className="size-4" />
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <LocalNote />
            <Button size="lg" onClick={save} disabled={busy || !changed}>
              {busy ? <LoaderCircle className="animate-spin" /> : <LayoutGrid />}
              Save PDF
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
