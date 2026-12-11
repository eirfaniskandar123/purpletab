"use client";

import { FileText, LoaderCircle, ShieldCheck, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { isPdf, MAX_PDF_BYTES, openPdf, PdfOpenError } from "@/lib/pdf/open";
import { extractParts } from "@/lib/pdf/pages";
import { thumbnail } from "@/lib/pdf/render";
import { clearHandoff, readHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";

/** Split dropped files into PDFs to use and plain reasons for the rest. */
export function sortFiles(files: File[]): { ok: File[]; bad: string[] } {
  const ok: File[] = [];
  const bad: string[] = [];
  for (const f of files) {
    if (!isPdf(f)) bad.push(`${f.name}: this tool takes PDF files`);
    else if (f.size > MAX_PDF_BYTES) bad.push(`${f.name}: bigger than 50 MB`);
    else ok.push(f);
  }
  return { ok, bad };
}

/** Files passed in from another page (the home drop zone or "Continue with"), taken once. */
export function useHandoff(add: (files: File[]) => void) {
  const took = useRef(false);
  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const handed = readHandoff();
    if (handed.length) {
      clearHandoff();
      add(handed);
    }
  }, [add]);
}

/** Skipped files and errors, above the tool. */
export function Notes({ skipped, error }: { skipped: string[]; error?: string }) {
  return (
    <>
      {skipped.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-border bg-muted p-3 text-sm">
          {skipped.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}

export function Progress({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span>
          {done} / {total}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-smooth" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
      </div>
    </div>
  );
}

export function LocalNote() {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <ShieldCheck aria-hidden="true" className="size-3.5" /> Made on your device. Nothing is uploaded.
    </p>
  );
}

/** A drawn page of a PDF, with a spinner while it draws. */
export function PdfThumb({ file, page = 1, className, turn = 0 }: { file: File; page?: number; className?: string; /** Extra turn shown, in degrees. */ turn?: number }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Draw a page only when it scrolls near the screen, so long PDFs stay quick.
  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    let live = true;
    let made = "";
    thumbnail(file, page)
      .then((u) => {
        made = u;
        if (live) setUrl(u);
        else URL.revokeObjectURL(u);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file, page, seen]);
  return (
    <div ref={box} className={cn("grid aspect-[3/4] place-items-center bg-white p-2", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          style={turn ? { transform: `rotate(${turn}deg) scale(${turn % 180 ? 0.74 : 1})` } : undefined}
          className="max-h-full max-w-full object-contain shadow-sm ring-1 ring-black/10 transition-transform duration-300 ease-smooth"
        />
      ) : failed ? (
        <FileText aria-hidden="true" className="size-8 text-zinc-400" />
      ) : (
        <LoaderCircle aria-label={`Drawing page ${page}`} className="size-5 animate-spin text-zinc-500" />
      )}
    </div>
  );
}

export function RemoveButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="absolute right-2 top-2 grid size-7 place-items-center rounded-lg bg-zinc-900/85 text-zinc-300 transition-[color,transform] duration-200 hover:scale-110 hover:text-white"
    >
      <X className="size-4" />
    </button>
  );
}

/** The result screen shared by the PDF tools. */
export function Done({ title, line, children, icon }: { title: string; line: ReactNode; children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="motion-pop grid size-16 place-items-center rounded-full bg-success-background text-success">{icon ?? <FileText aria-hidden="true" className="size-8" />}</span>
      <h2 className="motion-enter text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
      <div className="motion-enter text-muted-foreground">{line}</div>
      <div className="motion-enter flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

/** One PDF at a time: checks the file, counts its pages and keeps its bytes for the tool. */
export function usePdfFile() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [skipped, setSkipped] = useState<string[]>([]);
  const add = useCallback((files: File[]) => {
    const { ok, bad } = sortFiles(files);
    if (ok.length > 1) bad.push(`One PDF at a time, so ${ok.length - 1} ${ok.length === 2 ? "was" : "were"} skipped`);
    setSkipped(bad);
    const f = ok[0];
    if (!f) return;
    f.arrayBuffer()
      .then((buf) => openPdf(new Uint8Array(buf)))
      .then((doc) => {
        setFile(f);
        setPages(doc.getPageCount());
      })
      .catch((e) => setSkipped((s) => [...s, `${f.name}: ${e instanceof PdfOpenError ? e.message : "couldn't read this file"}`]));
  }, []);
  useHandoff(add);
  const reset = useCallback(() => {
    setFile(null);
    setPages(0);
    setSkipped([]);
  }, []);
  return { file, pages, skipped, add, reset };
}

const onePageCache = new WeakMap<File, Map<number, Promise<Uint8Array>>>();

/** One page of a file as its own small PDF, kept so previews don't reread the whole file. */
function onePage(file: File, page: number): Promise<Uint8Array> {
  let m = onePageCache.get(file);
  if (!m) onePageCache.set(file, (m = new Map()));
  let p = m.get(page);
  if (!p) {
    p = file.arrayBuffer().then(async (buf) => (await extractParts(new Uint8Array(buf), [[page]]))[0]);
    m.set(page, p);
  }
  return p;
}

/**
 * The real result on one page, redrawn a moment after the settings change.
 * `make` turns the one-page PDF into the marked one; `settings` names what it depends on.
 */
export function MarkPreview({ file, page, make, settings, label }: { file: File; page: number; make: (pdf: Uint8Array) => Promise<Uint8Array>; settings: string; label: string }) {
  const [url, setUrl] = useState("");
  const [problem, setProblem] = useState("");
  const latest = useRef(make);
  latest.current = make;
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      try {
        const out = await latest.current(await onePage(file, page));
        const u = await thumbnail(new File([out as BlobPart], "preview.pdf", { type: "application/pdf" }), 1, 520);
        if (!live) return URL.revokeObjectURL(u);
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return u;
        });
        setProblem("");
      } catch (e) {
        if (live) setProblem(e instanceof Error ? e.message : "Couldn't draw the preview.");
      }
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [file, page, settings]);
  return (
    <figure className="flex flex-col gap-2">
      <div className="relative grid aspect-[3/4] place-items-center overflow-hidden rounded-xl border border-border bg-muted">
        {problem ? (
          <p className="px-4 text-center text-sm text-zinc-700">{problem}</p>
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="absolute inset-3 size-[calc(100%-1.5rem)] object-contain drop-shadow-md" />
        ) : (
          <LoaderCircle aria-label="Drawing the preview" className="size-5 animate-spin text-zinc-500" />
        )}
      </div>
      <figcaption className="text-center text-xs text-muted-foreground">Preview of page {page}</figcaption>
    </figure>
  );
}
