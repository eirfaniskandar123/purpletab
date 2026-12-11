"use client";

import { ChevronLeft, ChevronRight, Download, LoaderCircle, RotateCcw, Signature as SignatureIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/image/process";
import { addImage, type SeenBox } from "@/lib/pdf/marks";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { openForRender, renderPage } from "@/lib/pdf/render";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, usePdfFile } from "./parts";
import { type Signature, SignaturePad } from "./SignaturePad";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The page drawn large, for placing the signature. Returns its picture and its shape (width / height as you see it). */
function usePageImage(file: File | null, page: number) {
  const [img, setImg] = useState<{ url: string; ratio: number } | null>(null);
  useEffect(() => {
    if (!file) return;
    let live = true;
    let made = "";
    setImg(null);
    (async () => {
      const doc = await openForRender(file);
      const p = await doc.getPage(page);
      const base = p.getViewport({ scale: 1 });
      const canvas = await renderPage(doc, page, Math.min(3, 1400 / base.width));
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
      if (!blob || !live) return;
      made = URL.createObjectURL(blob);
      setImg({ url: made, ratio: base.width / base.height });
    })().catch(() => live && setImg(null));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file, page]);
  return img;
}

export function SignPdf() {
  const accept = getTool("sign-pdf")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [page, setPage] = useState(1);
  const [sig, setSig] = useState<Signature | null>(null);
  const [box, setBox] = useState<SeenBox>({ left: 0.58, top: 0.8, width: 0.32, height: 0.08 });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const [error, setError] = useState("");
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: "move" | "size"; x: number; y: number; start: SeenBox } | null>(null);
  const shown = usePageImage(file, page);

  // Keep the box the signature's shape: its height follows its width.
  const ratio = shown?.ratio ?? 0.75;
  const fit = (b: SeenBox): SeenBox => {
    const width = clamp(b.width, 0.05, 1);
    const height = sig ? Math.min(1, (width * sig.height * ratio) / sig.width) : b.height;
    return { width, height, left: clamp(b.left, 0, 1 - width), top: clamp(b.top, 0, 1 - height) };
  };
  useEffect(() => {
    setBox((b) => fit(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, ratio]);

  useEffect(() => setPage(1), [file]);

  const onPointerDown = (kind: "move" | "size") => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, x: e.clientX, y: e.clientY, start: box };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const r = area.current?.getBoundingClientRect();
    if (!d || !r) return;
    const dx = (e.clientX - d.x) / r.width;
    const dy = (e.clientY - d.y) / r.height;
    setBox(fit(d.kind === "move" ? { ...d.start, left: d.start.left + dx, top: d.start.top + dy } : { ...d.start, width: d.start.width + dx }));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.05 : 0.01;
    const moves: Record<string, Partial<SeenBox>> = {
      ArrowLeft: { left: box.left - step },
      ArrowRight: { left: box.left + step },
      ArrowUp: { top: box.top - step },
      ArrowDown: { top: box.top + step },
      "+": { width: box.width + step },
      "=": { width: box.width + step },
      "-": { width: box.width - step },
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    setBox(fit({ ...box, ...m }));
  };

  const reset = () => {
    clear();
    setResult(null);
    setError("");
  };

  async function sign() {
    if (!file || !sig) return;
    setError("");
    setBusy(true);
    try {
      const out = await addImage(new Uint8Array(await file.arrayBuffer()), sig.png, page - 1, box);
      setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-signed.pdf` });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't sign the PDF: ${e.message}` : "Couldn't sign the PDF.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done title="Done. Your PDF is signed." line={`${result.name} · signed on page ${page} · ${formatBytes(result.blob.size)}`}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Move the signature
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
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to sign" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Page" className="motion-enter flex min-w-0 flex-[999_1_460px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 truncate font-semibold" title={file.name}>
                {file.name}
              </p>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" aria-label="Previous page" disabled={page <= 1 || busy} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft />
                </Button>
                <span className="text-sm tabular-nums" aria-live="polite">
                  Page {page} of {pages}
                </span>
                <Button variant="ghost" size="sm" aria-label="Next page" disabled={page >= pages || busy} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight />
                </Button>
                <Button variant="ghost" size="sm" disabled={busy} onClick={reset}>
                  Other PDF
                </Button>
              </div>
            </div>
            <div className="mx-auto w-full max-w-xl">
              <div ref={area} className="relative w-full select-none overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-black/10" style={{ aspectRatio: String(ratio) }}>
                {shown ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shown.url} alt={`Page ${page}`} draggable={false} className="absolute inset-0 size-full" />
                ) : (
                  <LoaderCircle aria-label="Drawing the page" className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 animate-spin text-zinc-500" />
                )}
                {sig && (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="Signature. Drag to move it, or use the arrow keys. Plus and minus change its size."
                    onPointerDown={onPointerDown("move")}
                    onPointerMove={onPointerMove}
                    onPointerUp={() => (drag.current = null)}
                    onKeyDown={onKey}
                    className="absolute cursor-move touch-none outline-2 outline-offset-2 outline-cta [outline-style:dashed] focus-visible:[outline-style:solid]"
                    style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sig.url} alt="" draggable={false} className="pointer-events-none size-full" />
                    <span
                      aria-hidden="true"
                      onPointerDown={onPointerDown("size")}
                      onPointerMove={onPointerMove}
                      onPointerUp={() => (drag.current = null)}
                      className="absolute -bottom-2 -right-2 size-4 cursor-nwse-resize rounded-full border-2 border-white bg-cta shadow"
                    />
                  </div>
                )}
              </div>
              <p className="mt-2 text-center text-xs text-muted-foreground">{sig ? "Drag the signature into place. Pull its corner to resize it." : "Make your signature on the right, then place it here."}</p>
            </div>
          </section>

          <aside aria-label="Signature settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Your signature">
              <SignaturePad onChange={setSig} />
            </Section>
            <div className="flex flex-col gap-3 border-t border-border p-5">
              <Button size="lg" onClick={sign} disabled={busy || !sig || !shown}>
                {busy ? <LoaderCircle className="animate-spin" /> : <SignatureIcon />}
                Sign page {page}
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
