"use client";

import { ArrowDown, ArrowUp, Download, FileText, LoaderCircle, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { canvasToBlob, fileToCanvas, fileType, inspect, isHeic } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { stagger } from "@/lib/motion";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { layoutPage, type Margin, type Orientation, type PageSize } from "@/lib/pdf/layout";
import { clearHandoff, readHandoff } from "@/lib/store/handoff";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "./Dropzone";
import { checkImages } from "./file-check";

const MAX_FILES = 100;
const MAX_BYTES = 50 * 1024 * 1024;

interface Item {
  id: string;
  file: File;
  url: string;
  width?: number;
  height?: number;
}

type Quality = "small" | "best";

/** True when any pixel is noticeably transparent (checked on a small copy). */
function hasTransparency(c: HTMLCanvasElement) {
  const k = Math.min(1, 160 / Math.max(c.width, c.height));
  const s = document.createElement("canvas");
  s.width = Math.max(1, Math.round(c.width * k));
  s.height = Math.max(1, Math.round(c.height * k));
  const x = s.getContext("2d")!;
  x.drawImage(c, 0, 0, s.width, s.height);
  const d = x.getImageData(0, 0, s.width, s.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

export function ImageToPdf() {
  const accept = getTool("image-to-pdf")!.accept!;
  const [items, setItems] = useState<Item[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [size, setSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [margin, setMargin] = useState<Margin>("small");
  const [quality, setQuality] = useState<Quality>("small");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; pages: number } | null>(null);
  const [error, setError] = useState("");
  const took = useRef(false);
  const count = useRef(0);

  useEffect(() => {
    count.current = items.length;
  }, [items.length]);

  const addFiles = useCallback(
    async (files: File[]) => {
      const bad: string[] = [];
      const sized: File[] = [];
      for (const f of files) {
        if (accept.includes(fileType(f)) && f.size > MAX_BYTES) bad.push(`${f.name}: bigger than 50 MB`);
        else sized.push(f);
      }
      const { ok, skipped, notes } = await checkImages(sized, accept);
      bad.push(...skipped, ...notes);
      const room = Math.max(0, MAX_FILES - count.current);
      if (ok.length > room) bad.push(`Up to ${MAX_FILES} images per PDF, so ${ok.length - room} were skipped`);
      const next = ok.slice(0, room).map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url: isHeic(file) ? "" : URL.createObjectURL(file),
      }));
      count.current += next.length;
      setRejected(bad);
      setResult(null);
      setItems((prev) => [...prev, ...next]);
      for (const it of next) {
        inspect(it.file)
          .then(({ preview, ...d }) => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, ...d, url: preview ?? x.url } : x))))
          .catch(() => {
            setRejected((r) => [...r, `${it.file.name}: couldn't read this image`]);
            setItems((all) => all.filter((x) => x.id !== it.id));
          });
      }
    },
    [accept],
  );

  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const handed = readHandoff();
    if (handed.length) {
      clearHandoff();
      addFiles(handed);
    }
  }, [addFiles]);

  const move = (i: number, d: -1 | 1) =>
    setItems((all) => {
      const j = i + d;
      if (j < 0 || j >= all.length) return all;
      const next = all.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const remove = (id: string) =>
    setItems((all) => {
      const it = all.find((x) => x.id === id);
      if (it?.url) URL.revokeObjectURL(it.url);
      return all.filter((x) => x.id !== id);
    });

  const reset = () => {
    items.forEach((it) => it.url && URL.revokeObjectURL(it.url));
    setItems([]);
    setResult(null);
    setRejected([]);
    setError("");
  };

  async function create() {
    setError("");
    setBusy({ done: 0, total: items.length });
    try {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      doc.setProducer(SITE_NAME);
      doc.setCreator(`${SITE_NAME} (${new URL(SITE_URL).host})`);
      const maxSide = quality === "small" ? 2000 : 5000;
      const jpgQuality = quality === "small" ? 0.8 : 0.92;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const canvas = await fileToCanvas(it.file, maxSide);
        const alpha = fileType(it.file) !== "image/jpeg" && !isHeic(it.file) && hasTransparency(canvas);
        const blob = await canvasToBlob(canvas, alpha ? "image/png" : "image/jpeg", jpgQuality);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const img = alpha ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const l = layoutPage(it.width ?? canvas.width, it.height ?? canvas.height, { size, orientation, margin });
        doc.addPage([l.pageW, l.pageH]).drawImage(img, { x: l.x, y: l.y, width: l.w, height: l.h });
        setBusy({ done: i + 1, total: items.length });
      }
      const pdf = await doc.save();
      const name = items.length === 1 ? `${items[0].file.name.replace(/\.[^./\\]+$/, "") || "image"}.pdf` : "localtab-images.pdf";
      setResult({ blob: new Blob([pdf as BlobPart], { type: "application/pdf" }), name, pages: items.length });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't create the PDF: ${e.message}` : "Couldn't create the PDF.");
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="motion-pop grid size-16 place-items-center rounded-full bg-success-background text-success shadow-[0_0_40px_var(--glow)]">
          <FileText aria-hidden="true" className="size-8" />
        </span>
        <h2 className="motion-enter text-3xl font-semibold tracking-tight sm:text-4xl">Done. Your PDF is ready.</h2>
        <p style={stagger(1)} className="motion-enter text-muted-foreground">
          {result.name} · {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.blob.size)}
        </p>
        <div style={stagger(2)} className="motion-enter flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
            <Download /> Download PDF
          </Button>
          <Button size="lg" variant="outline" onClick={() => setResult(null)}>
            Change settings
          </Button>
          <Button size="lg" variant="ghost" onClick={reset}>
            <RotateCcw /> Start over
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {rejected.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          {rejected.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <Dropzone accept={accept} onFiles={addFiles} title="Drop images to turn into a PDF" hint={`JPG, PNG, WebP, HEIC and more · up to ${MAX_FILES} pictures, 50 MB each · or paste with Ctrl + V`} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Pages" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {items.length} {items.length === 1 ? "page" : "pages"}
                </p>
                <p className="text-sm text-muted-foreground">In this order. Use the arrows to move a page.</p>
              </div>
              <Button variant="ghost" onClick={reset} disabled={!!busy}>
                Clear all
              </Button>
            </div>
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
              {items.map((it, i) => (
                <li key={it.id} style={stagger(i)} className="motion-pop overflow-hidden rounded-xl border border-border bg-background">
                  <div className="relative grid aspect-[3/4] place-items-center bg-white/95 p-2">
                    {it.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.url} alt="" className="max-h-full max-w-full object-contain shadow-sm" />
                    ) : (
                      <LoaderCircle aria-label="Opening photo" className="size-5 animate-spin text-zinc-500" />
                    )}
                    <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-primary font-mono text-[11px] font-semibold text-primary-foreground">
                      {i + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(it.id)}
                      disabled={!!busy}
                      aria-label={`Remove ${it.file.name}`}
                      className="absolute right-2 top-2 grid size-7 place-items-center rounded-lg bg-zinc-900/85 text-zinc-300 transition-[color,transform] duration-200 hover:scale-110 hover:text-white"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs" title={it.file.name}>
                      {it.file.name}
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

          <aside aria-label="PDF settings" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Page size">
              <Segmented
                label="Page size"
                value={size}
                options={[
                  { value: "a4", label: "A4" },
                  { value: "letter", label: "Letter" },
                  { value: "fit", label: "Fit to image" },
                ]}
                onChange={setSize}
              />
            </Section>
            {size !== "fit" && (
              <Section title="Orientation" hint="Auto turns each page to match its image.">
                <Segmented
                  label="Orientation"
                  value={orientation}
                  options={[
                    { value: "auto", label: "Auto" },
                    { value: "portrait", label: "Portrait" },
                    { value: "landscape", label: "Landscape" },
                  ]}
                  onChange={setOrientation}
                />
              </Section>
            )}
            <Section title="Margin">
              <Segmented
                label="Margin"
                value={margin}
                options={[
                  { value: "none", label: "None" },
                  { value: "small", label: "Small" },
                  { value: "large", label: "Large" },
                ]}
                onChange={setMargin}
              />
            </Section>
            <Section title="File size" hint={quality === "small" ? "Good for email and upload forms." : "Full detail for printing. The PDF can be large."}>
              <Segmented
                label="File size"
                value={quality}
                options={[
                  { value: "small", label: "Smaller file" },
                  { value: "best", label: "Best quality" },
                ]}
                onChange={setQuality}
              />
            </Section>
            <div className="flex flex-col gap-3 border-t border-border p-5">
              {busy && (
                <div className="flex flex-col gap-2" role="status" aria-live="polite">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Adding pages…</span>
                    <span>
                      {busy.done} / {busy.total}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary shadow-[0_0_12px_var(--glow)] transition-[width] duration-300 ease-smooth" style={{ width: `${(busy.done / Math.max(1, busy.total)) * 100}%` }} />
                  </div>
                </div>
              )}
              <Button size="lg" onClick={create} disabled={!!busy || items.some((i) => !i.width)}>
                {busy ? <LoaderCircle className="animate-spin" /> : <FileText />}
                Create PDF
              </Button>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck aria-hidden="true" className="size-3.5" /> Made on your device. Nothing is uploaded.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
