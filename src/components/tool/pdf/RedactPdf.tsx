"use client";

import { Download, EyeOff, LoaderCircle, RotateCcw, X } from "lucide-react";
import { type FormEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { type Box, buildRedacted, type DrawnPage, type Found, findIn, type Quick, quickFind, readRuns, type Run, wordsPattern } from "@/lib/pdf/redact";
import { openForRender, renderError, renderPage, thumbnail } from "@/lib/pdf/render";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Note, Toggle } from "../creator/parts";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, PdfThumb, Progress, usePdfFile } from "./parts";

type Size = { w: number; h: number };
interface Mark {
  id: number;
  page: number;
  boxes: Box[];
  label: string;
}

const QUICK: { kind: Quick; label: string }[] = [
  { kind: "emails", label: "Emails" },
  { kind: "phones", label: "Phone numbers" },
  { kind: "numbers", label: "Card and bank numbers" },
];
const MAX_THUMBS = 300;
/** Marked pages are drawn at about 180 dpi. */
const DRAW_SCALE = 2.5;

let nextId = 1;

export function RedactPdf() {
  const accept = getTool("redact-pdf")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [runs, setRuns] = useState<Run[][] | null>(null);
  const [sizes, setSizes] = useState<Size[]>([]);
  const [page, setPage] = useState(1);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [colour, setColour] = useState<"black" | "white">("black");
  const [view, setView] = useState<"marking" | "result">("marking");
  const [removeHidden, setRemoveHidden] = useState(true);
  const [busy, setBusy] = useState<{ label: string; done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; count: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    let live = true;
    setRuns(null);
    setSizes([]);
    setMarks([]);
    setPage(1);
    setMessage("");
    (async () => {
      const doc = await openForRender(file);
      const all: Run[][] = [];
      const ss: Size[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const p = await doc.getPage(n);
        const v = p.getViewport({ scale: 1 });
        ss.push({ w: v.width, h: v.height });
        all.push(await readRuns(p));
      }
      if (!live) return;
      setSizes(ss);
      setRuns(all);
    })().catch((e) => live && setError(`Couldn't read this PDF: ${renderError(e)}.`));
    return () => {
      live = false;
    };
  }, [file]);

  const pagesMarked = useMemo(() => new Set(marks.map((m) => m.page)), [marks]);

  const reset = () => {
    clear();
    setResult(null);
    setError("");
    setQuery("");
  };

  /** Add what was found, skipping anything already marked in the same place. */
  function addFound(found: { page: number; f: Found }[], what: string) {
    const fresh = found.filter(({ page: p, f }) => !marks.some((m) => m.page === p && m.boxes.length === f.boxes.length && m.boxes.every((b, i) => Math.abs(b.x - f.boxes[i].x) < 1 && Math.abs(b.y - f.boxes[i].y) < 1 && Math.abs(b.w - f.boxes[i].w) < 1)));
    setMarks((ms) => [...ms, ...fresh.map(({ page: p, f }) => ({ id: nextId++, page: p, boxes: f.boxes, label: f.text }))]);
    const pagesHit = new Set(found.map((x) => x.page)).size;
    setMessage(found.length ? `${found.length} ${what} found on ${pagesHit} ${pagesHit === 1 ? "page" : "pages"}${fresh.length < found.length ? `, ${found.length - fresh.length} already marked` : ""}.` : `No ${what} found.`);
    const first = fresh[0]?.page;
    if (first && !found.some((x) => x.page === page)) setPage(first);
  }

  function findWords(e?: FormEvent) {
    e?.preventDefault();
    const re = wordsPattern(query);
    if (!re || !runs) return;
    addFound(
      runs.flatMap((r, i) => findIn(r, re).map((f) => ({ page: i + 1, f }))),
      `match${query.trim() ? "es" : ""} for “${query.trim()}”`,
    );
  }

  function findQuick(kind: Quick, label: string) {
    if (!runs) return;
    addFound(
      runs.flatMap((r, i) => quickFind(r, kind).map((f) => ({ page: i + 1, f }))),
      label.toLowerCase(),
    );
  }

  async function run() {
    if (!file || !marks.length) return;
    setError("");
    const todo = [...pagesMarked].sort((a, b) => a - b);
    setBusy({ label: "Drawing the marked pages…", done: 0, total: todo.length });
    try {
      const doc = await openForRender(file);
      const drawn: DrawnPage[] = [];
      const boxes = new Map<number, Box[]>();
      for (const [i, n] of todo.entries()) {
        const list = marks.filter((m) => m.page === n).flatMap((m) => m.boxes);
        boxes.set(n, list);
        const canvas = await renderPage(doc, n, DRAW_SCALE);
        const k = canvas.width / sizes[n - 1].w;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = colour === "black" ? "#000" : "#fff";
        for (const b of list) ctx.fillRect(Math.floor(b.x * k), Math.floor(b.y * k), Math.ceil(b.w * k) + 1, Math.ceil(b.h * k) + 1);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
        if (!blob) throw new Error("couldn't draw a page");
        drawn.push({ page: n, bytes: new Uint8Array(await blob.arrayBuffer()), type: "jpg" });
        canvas.width = canvas.height = 0;
        setBusy({ label: "Drawing the marked pages…", done: i + 1, total: todo.length });
      }
      const out = await buildRedacted(new Uint8Array(await file.arrayBuffer()), drawn, boxes, { colour, removeHidden });
      setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-redacted.pdf`, count: marks.reduce((s, m) => s + m.boxes.length, 0) });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't redact the PDF: ${e.message}` : "Couldn't redact the PDF.");
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    return (
      <Done title="Done. The marked parts are gone." line={`${result.name} · ${formatBytes(result.blob.size)} · ${result.count} ${result.count === 1 ? "box" : "boxes"}`} icon={<EyeOff aria-hidden="true" className="size-8" />}>
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download redacted PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => setResult(null)}>
          Change marks
        </Button>
        <Button size="lg" variant="ghost" onClick={reset}>
          <RotateCcw /> Start over
        </Button>
      </Done>
    );
  }

  const here = marks.filter((m) => m.page === page);
  const noText = runs && runs.every((r) => r.length === 0);

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!file ? (
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to redact" noun={["a PDF", "PDFs"]} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Page" className="motion-enter flex min-w-0 flex-[999_1_460px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold" title={file.name}>
                  {file.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  Page {page} of {pages}
                  {here.length > 0 && ` · ${here.length} marked here`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Segmented
                  label="Show"
                  className="w-auto whitespace-nowrap"
                  value={view}
                  options={[
                    { value: "marking", label: "While marking" },
                    { value: "result", label: "The result" },
                  ]}
                  onChange={setView}
                />
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={reset}>
                  Other PDF
                </Button>
              </div>
            </div>
            {sizes[page - 1] ? (
              <RedactStage
                file={file}
                page={page}
                size={sizes[page - 1]}
                marks={here}
                result={view === "result"}
                colour={colour}
                onDraw={(b) => {
                  setMarks((ms) => [...ms, { id: nextId++, page, boxes: [b], label: "Box you drew" }]);
                  setMessage("");
                }}
                onRemove={(id) => setMarks((ms) => ms.filter((m) => m.id !== id))}
              />
            ) : (
              <div className="grid aspect-[3/4] place-items-center rounded-xl bg-muted">
                <LoaderCircle aria-label="Reading the pages" className="size-5 animate-spin text-zinc-500" />
              </div>
            )}
            {pages > 1 && (
              <ol aria-label="Pages" className="flex gap-2 overflow-x-auto pb-1">
                {Array.from({ length: Math.min(pages, MAX_THUMBS) }, (_, i) => i + 1).map((n) => (
                  <li key={n} className="w-16 shrink-0">
                    <button
                      type="button"
                      aria-pressed={n === page}
                      aria-label={`Page ${n}${pagesMarked.has(n) ? ", has marks" : ""}`}
                      onClick={() => setPage(n)}
                      className={cn("relative block w-full overflow-hidden rounded-lg border-2 bg-background", n === page ? "border-foreground" : "border-border")}
                    >
                      <PdfThumb file={file} page={n} className="p-1" />
                      <span className={cn("absolute bottom-1 right-1 rounded px-1 font-mono text-[10px]", pagesMarked.has(n) ? "bg-cta text-cta-foreground" : "bg-foreground text-background")}>{n}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <aside aria-label="Redact settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="Find text to black out" hint="Every match on every page is marked. Or drag on the page to draw a box.">
              <form onSubmit={findWords} className="flex gap-2">
                <Input aria-label="Text to find" placeholder="A name, a number, a word" value={query} onChange={(e) => setQuery(e.target.value)} disabled={!runs} />
                <Button type="submit" variant="outline" disabled={!runs || !query.trim()}>
                  Find
                </Button>
              </form>
              <div role="group" aria-label="Find all" className="flex flex-wrap gap-1.5">
                {QUICK.map((q) => (
                  <button
                    key={q.kind}
                    type="button"
                    disabled={!runs}
                    onClick={() => findQuick(q.kind, q.label)}
                    className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[13px] text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground disabled:opacity-50"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              {message && (
                <p className="text-[13px] text-muted-foreground" aria-live="polite">
                  {message}
                </p>
              )}
              {noText && <Note tone="warn">This PDF has no text to search: it looks like scanned pictures. Draw boxes over what to hide instead.</Note>}
            </Section>
            <Section
              title="Marked"
              aside={
                marks.length > 0 && (
                  <button type="button" onClick={() => setMarks([])} className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                    Clear all
                  </button>
                )
              }
            >
              {marks.length ? (
                <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
                  {marks.map((m) => (
                    <li key={m.id} className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-[13px]">
                      <button type="button" onClick={() => setPage(m.page)} className="min-w-0 flex-1 truncate text-left font-mono" title={m.label}>
                        {m.label}
                      </button>
                      <span className="shrink-0 text-xs text-muted-foreground">p. {m.page}</span>
                      <button type="button" aria-label={`Remove ${m.label} on page ${m.page}`} onClick={() => setMarks((ms) => ms.filter((x) => x.id !== m.id))} className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground">
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-muted-foreground">Nothing marked yet.</p>
              )}
            </Section>
            <Section title="Box colour">
              <Segmented
                label="Box colour"
                value={colour}
                options={[
                  { value: "black", label: "Black" },
                  { value: "white", label: "White" },
                ]}
                onChange={setColour}
              />
            </Section>
            <Section title="Hidden details">
              <Toggle id="redact-hidden" label="Remove hidden details too" hint="The title, author, comments, form data, bookmarks and attachments." checked={removeHidden} onChange={setRemoveHidden} />
              <Note>Pages with boxes are rebuilt as pictures, so the text under the boxes is really gone and can’t be copied or searched. Pages without boxes stay as they are.</Note>
            </Section>
            <div className="flex flex-col gap-3 border-t border-border p-5">
              {busy && <Progress label={busy.label} done={busy.done} total={busy.total} />}
              <Button size="lg" onClick={run} disabled={!!busy || !marks.length}>
                {busy ? <LoaderCircle className="animate-spin" /> : <EyeOff />}
                Redact PDF
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

/** The page: drag to draw a box; marks show as outlines, or as the solid boxes of the result. */
function RedactStage({ file, page, size, marks, result, colour, onDraw, onRemove }: { file: File; page: number; size: Size; marks: Mark[]; result: boolean; colour: "black" | "white"; onDraw: (b: Box) => void; onRemove: (id: number) => void }) {
  const [url, setUrl] = useState("");
  const [ghost, setGhost] = useState<Box | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  // On a touch screen the page fills most of the screen. Until you tap Draw, a swipe over it scrolls.
  const [touch, setTouch] = useState(false);
  const [armed, setArmed] = useState(false);
  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);

  useEffect(() => {
    let live = true;
    let made = "";
    setUrl("");
    thumbnail(file, page, 900).then((u) => {
      made = u;
      if (live) setUrl(u);
      else URL.revokeObjectURL(u);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file, page]);

  const at = (e: ReactPointerEvent) => {
    const r = el.current!.getBoundingClientRect();
    const k = size.w / r.width;
    return { x: Math.max(0, Math.min(size.w, (e.clientX - r.left) * k)), y: Math.max(0, Math.min(size.h, (e.clientY - r.top) * k)) };
  };
  const boxFrom = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  const pct = (b: Box) => ({ left: `${(b.x / size.w) * 100}%`, top: `${(b.y / size.h) * 100}%`, width: `${(b.w / size.w) * 100}%`, height: `${(b.h / size.h) * 100}%` });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-2">
      {touch && !result && (
        <Button variant={armed ? "secondary" : "outline"} size="sm" className="self-start" aria-pressed={armed} onClick={() => setArmed(!armed)}>
          {armed ? "Done drawing" : "Draw a box"}
        </Button>
      )}
      <div
        ref={el}
        role="application"
        aria-label={`Page ${page}. Drag to draw a box over what to hide.`}
        className={cn("relative cursor-crosshair select-none bg-white shadow-sm ring-1 ring-black/10", armed && "touch-none")}
        style={{ aspectRatio: `${size.w} / ${size.h}` }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          if (e.pointerType === "touch" && !armed) return;
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          start.current = at(e);
          setGhost(null);
        }}
        onPointerMove={(e) => start.current && setGhost(boxFrom(start.current, at(e)))}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          setGhost(null);
          if (!s) return;
          const b = boxFrom(s, at(e));
          if (b.w > 3 && b.h > 3) onDraw(b);
        }}
        onPointerCancel={() => {
          start.current = null;
          setGhost(null);
        }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" draggable={false} className="absolute inset-0 size-full" />
        ) : (
          <LoaderCircle aria-label="Drawing the page" className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 animate-spin text-zinc-500" />
        )}
        {marks.map((m) =>
          m.boxes.map((b, i) => (
            <div
              key={`${m.id}-${i}`}
              className={cn("absolute", result ? (colour === "black" ? "bg-black" : "bg-white ring-1 ring-zinc-300") : "border-2 border-cta bg-cta/20")}
              style={pct(b)}
            >
              {!result && i === 0 && (
                <button
                  type="button"
                  aria-label={`Remove ${m.label}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onRemove(m.id)}
                  className="absolute -right-2.5 -top-2.5 grid size-5 place-items-center rounded-full bg-cta text-cta-foreground shadow"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )),
        )}
        {ghost && <div aria-hidden="true" className="absolute border-2 border-dashed border-cta bg-cta/15" style={pct(ghost)} />}
      </div>
    </div>
  );
}
