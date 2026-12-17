"use client";

import { Crop, Download, LoaderCircle, RotateCcw, Scaling } from "lucide-react";
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import { blankEdges, clampEdges, cropPdf, type Edges, MM, NO_EDGES, PAPER, pickPages, resizePdf, resizePlan, type ResizeOptions, type Which } from "@/lib/pdf/crop";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { openForRender, renderPage, thumbnail } from "@/lib/pdf/render";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Note } from "../creator/parts";
import { Dropzone } from "../Dropzone";
import { Counter } from "../text/Counter";
import { Done, LocalNote, MarkPreview, Notes, PdfThumb, Progress, usePdfFile } from "./parts";

type Size = { w: number; h: number };
type Apply = "all" | "this" | "odd" | "even";
type Paper = keyof typeof PAPER;
const MAX_THUMBS = 300;
/** Space left round the content when trimming, in points. */
const TRIM_PAD = 3 * MM;

const mm = (pt: number) => Math.round(pt / MM);

export function CropPdf() {
  const accept = getTool("crop-pdf")!.accept!;
  const { file, pages, skipped, add, reset: clear } = usePdfFile();
  const [job, setJob] = useState<"crop" | "resize">("crop");
  const [sizes, setSizes] = useState<Size[]>([]);
  const [page, setPage] = useState(1);
  const [edges, setEdges] = useState<Map<number, Edges>>(new Map());
  const [apply, setApply] = useState<Apply>("all");
  const [paper, setPaper] = useState<Paper>("A4");
  const [fit, setFit] = useState<ResizeOptions["fit"]>("scale");
  const [orientation, setOrientation] = useState<ResizeOptions["orientation"]>("same");
  const [busy, setBusy] = useState<{ label: string; done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; what: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    let live = true;
    setSizes([]);
    setPage(1);
    setEdges(new Map());
    (async () => {
      const doc = await openForRender(file);
      const out: Size[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const v = (await doc.getPage(n)).getViewport({ scale: 1 });
        out.push({ w: v.width, h: v.height });
      }
      if (live) setSizes(out);
    })().catch(() => live && setError("Couldn't read the page sizes."));
    return () => {
      live = false;
    };
  }, [file]);

  const size = sizes[page - 1];
  const current = edges.get(page) ?? NO_EDGES;
  const which: Which = apply === "this" ? page : apply;
  const options: ResizeOptions = { paper: PAPER[paper], fit, orientation };
  const cropped = [...edges.values()].filter((e) => e.top || e.bottom || e.left || e.right).length;

  const reset = () => {
    clear();
    setResult(null);
    setError("");
  };

  /** Set the edges on the pages "Crop" points at, fitted to each page. */
  function setFor(e: Edges) {
    setEdges((m) => {
      const t = new Map(m);
      for (const n of pickPages(which, pages)) {
        const s = sizes[n - 1];
        if (s) t.set(n, clampEdges(e, s.w, s.h));
      }
      return t;
    });
  }

  async function trim() {
    if (!file) return;
    const list = pickPages(which, pages);
    setBusy({ label: "Finding the white edges…", done: 0, total: list.length });
    try {
      const doc = await openForRender(file);
      const found = new Map<number, Edges>();
      for (const [i, n] of list.entries()) {
        const s = sizes[n - 1];
        const canvas = await renderPage(doc, n, 420 / Math.max(s.w, s.h));
        const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
        const b = blankEdges(data, canvas.width, canvas.height);
        if (b) found.set(n, clampEdges({ top: b.top * s.h - TRIM_PAD, bottom: b.bottom * s.h - TRIM_PAD, left: b.left * s.w - TRIM_PAD, right: b.right * s.w - TRIM_PAD }, s.w, s.h));
        setBusy({ label: "Finding the white edges…", done: i + 1, total: list.length });
      }
      setEdges((m) => new Map([...m, ...found]));
    } catch {
      setError("Couldn't find the edges on these pages.");
    } finally {
      setBusy(null);
    }
  }

  async function run() {
    if (!file) return;
    setError("");
    setBusy({ label: job === "crop" ? "Cropping…" : "Resizing…", done: 0, total: 1 });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const out = job === "crop" ? await cropPdf(bytes, edges) : await resizePdf(bytes, options);
      setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-${job === "crop" ? "cropped" : paper.toLowerCase()}.pdf`, what: job === "crop" ? `Cropped ${cropped} ${cropped === 1 ? "page" : "pages"}.` : `Every page is on ${paper} paper.` });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't change the pages: ${e.message}` : "Couldn't change the pages.");
    } finally {
      setBusy(null);
    }
  }

  if (result) {
    return (
      <Done title={`Done. ${result.what}`} line={`${result.name} · ${formatBytes(result.blob.size)}`}>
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

  const plan = size && resizePlan(size, options);
  const resizeLine =
    size && plan
      ? fit === "scale"
        ? `Page ${page} is ${mm(size.w)} × ${mm(size.h)} mm. On ${paper} it is ${Math.abs(plan.scale - 1) < 0.005 ? "kept at full size" : plan.scale < 1 ? `shrunk to ${Math.round(plan.scale * 100)}%` : `grown to ${Math.round(plan.scale * 100)}%`}, so nothing is cut off.`
        : plan.cut.x > 0.5 || plan.cut.y > 0.5
          ? `Page ${page} is ${mm(size.w)} × ${mm(size.h)} mm. On ${paper} (${mm(plan.w)} × ${mm(plan.h)} mm) it is kept at full size, so ${[plan.cut.x > 0.5 && `${mm(plan.cut.x) || "under 1"} mm on the left and right`, plan.cut.y > 0.5 && `${mm(plan.cut.y) || "under 1"} mm at the top and bottom`].filter(Boolean).join(" and ")} ${plan.cut.x > 0.5 && plan.cut.y > 0.5 ? "are" : "is"} cut off. Use Scale to fit to keep everything.`
          : `Page ${page} is ${mm(size.w)} × ${mm(size.h)} mm. On ${paper} it is kept at full size, with white space round it.`
      : "";

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!file ? (
        <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to crop or resize" noun={["a PDF", "PDFs"]} />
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
                  {size && ` · ${mm(size.w)} × ${mm(size.h)} mm`}
                </p>
              </div>
              <Button variant="ghost" size="sm" disabled={!!busy} onClick={reset}>
                Other PDF
              </Button>
            </div>
            {job === "crop" ? (
              size ? (
                <CropStage file={file} page={page} size={size} edges={current} onChange={setFor} />
              ) : (
                <div className="grid aspect-[3/4] place-items-center rounded-xl bg-muted">
                  <LoaderCircle aria-label="Reading the pages" className="size-5 animate-spin text-zinc-500" />
                </div>
              )
            ) : (
              <div className="mx-auto w-full max-w-sm">
                <MarkPreview file={file} page={page} label={`Page ${page} on ${paper} paper`} settings={JSON.stringify(options)} make={(one) => resizePdf(one, options)} />
              </div>
            )}
            {pages > 1 && (
              <ol aria-label="Pages" className="flex gap-2 overflow-x-auto pb-1">
                {Array.from({ length: Math.min(pages, MAX_THUMBS) }, (_, i) => i + 1).map((n) => (
                  <li key={n} className="w-16 shrink-0">
                    <button
                      type="button"
                      aria-pressed={n === page}
                      aria-label={`Page ${n}`}
                      onClick={() => setPage(n)}
                      className={cn("relative block w-full overflow-hidden rounded-lg border-2 bg-background", n === page ? "border-foreground" : "border-border")}
                    >
                      <PdfThumb file={file} page={n} className="p-1" />
                      <span className="absolute bottom-1 right-1 rounded bg-foreground px-1 font-mono text-[10px] text-background">{n}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <aside aria-label="Crop and resize settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <Section title="What to do">
              <Segmented
                label="What to do"
                value={job}
                options={[
                  { value: "crop", label: "Crop" },
                  { value: "resize", label: "Resize" },
                ]}
                onChange={setJob}
              />
            </Section>
            {job === "crop" ? (
              <>
                <Section title="Edges to cut off" hint="Drag the box or its corners over the part to keep, or type the edges in millimetres.">
                  {/* The fields wait for the page size, so a number typed early isn't lost. */}
                  <div className="grid grid-cols-2 gap-3">
                    {size && (["top", "bottom", "left", "right"] as const).map((k) => (
                      <label key={k} className="flex flex-col gap-1 text-[13px] font-medium capitalize">
                        {k}
                        <Counter id={`crop-${k}`} label={k[0].toUpperCase() + k.slice(1)} value={mm(current[k])} min={0} max={mm(k === "top" || k === "bottom" ? size.h : size.w)} onChange={(v) => setFor({ ...current, [k]: v * MM })} />
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" disabled={!!busy || !sizes.length} onClick={trim}>
                      Trim white edges
                    </Button>
                    <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => setFor(NO_EDGES)}>
                      Reset
                    </Button>
                  </div>
                </Section>
                <Section title="Crop">
                  <Segmented
                    label="Pages to crop"
                    className="whitespace-nowrap"
                    value={apply}
                    options={[
                      { value: "all", label: "All pages" },
                      { value: "this", label: "This page" },
                      { value: "odd", label: "Odd" },
                      { value: "even", label: "Even" },
                    ]}
                    onChange={setApply}
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">Changes and Trim white edges apply to {apply === "all" ? "every page" : apply === "this" ? `page ${page} only` : `the ${apply} pages`}. Odd and even help with scanned books.</p>
                </Section>
                <div className="border-t border-border px-5 py-4">
                  <Note>Cropping hides the edges. What’s outside the box is still in the file. To remove something for good, use Redact PDF.</Note>
                </div>
              </>
            ) : (
              <>
                <Section title="New paper size">
                  <Segmented label="New paper size" value={paper} options={(Object.keys(PAPER) as Paper[]).map((p) => ({ value: p, label: p }))} onChange={setPaper} />
                </Section>
                <Section title="Pages that don’t match">
                  <Segmented
                    label="Pages that don’t match"
                    value={fit}
                    options={[
                      { value: "scale", label: "Scale to fit" },
                      { value: "keep", label: "Keep the size" },
                    ]}
                    onChange={setFit}
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">{fit === "scale" ? "Shrinks or grows each page to fill the paper, keeping its shape." : "Centres each page on the new paper as it is."}</p>
                </Section>
                <Section title="Orientation">
                  <Segmented
                    label="Orientation"
                    className="whitespace-nowrap"
                    value={orientation}
                    options={[
                      { value: "same", label: "As each page" },
                      { value: "portrait", label: "Portrait" },
                      { value: "landscape", label: "Landscape" },
                    ]}
                    onChange={setOrientation}
                  />
                </Section>
                <div className="border-t border-border px-5 py-4">
                  <Note tone={fit === "keep" && plan && (plan.cut.x > 0.5 || plan.cut.y > 0.5) ? "warn" : "info"}>{resizeLine || "Reading the page sizes…"}</Note>
                </div>
              </>
            )}
            <div className="flex flex-col gap-3 border-t border-border p-5">
              {busy && <Progress label={busy.label} done={busy.done} total={busy.total} />}
              <Button size="lg" onClick={run} disabled={!!busy || !sizes.length || (job === "crop" && !cropped)}>
                {busy ? <LoaderCircle className="animate-spin" /> : job === "crop" ? <Crop /> : <Scaling />}
                {job === "crop" ? "Crop PDF" : "Resize PDF"}
              </Button>
              <LocalNote />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

type Drag = { kind: "move" | "nw" | "ne" | "sw" | "se"; x: number; y: number; start: Edges };

/** The page with a box to drag: what's inside the box is kept. */
function CropStage({ file, page, size, edges, onChange }: { file: File; page: number; size: Size; edges: Edges; onChange: (e: Edges) => void }) {
  const [url, setUrl] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    let live = true;
    let made = "";
    setUrl("");
    thumbnail(file, page, 720).then((u) => {
      made = u;
      if (live) setUrl(u);
      else URL.revokeObjectURL(u);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file, page]);

  const down = (kind: Drag["kind"]) => (e: ReactPointerEvent) => {
    // On a touch screen a swipe over the page scrolls it. Only the corners move the crop there.
    if (kind === "move" && e.pointerType === "touch") return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { kind, x: e.clientX, y: e.clientY, start: edges };
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const k = size.w / el.clientWidth;
    const dx = (e.clientX - d.x) * k;
    const dy = (e.clientY - d.y) * k;
    const s = d.start;
    let n: Edges;
    if (d.kind === "move") {
      const mx = Math.max(-s.left, Math.min(s.right, dx));
      const my = Math.max(-s.top, Math.min(s.bottom, dy));
      n = { top: s.top + my, bottom: s.bottom - my, left: s.left + mx, right: s.right - mx };
    } else {
      n = { ...s };
      if (d.kind[0] === "n") n.top = s.top + dy;
      else n.bottom = s.bottom - dy;
      if (d.kind[1] === "w") n.left = s.left + dx;
      else n.right = s.right - dx;
    }
    onChange(n);
  };
  const up = () => {
    drag.current = null;
  };

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const inside = { top: pct(edges.top, size.h), bottom: pct(edges.bottom, size.h), left: pct(edges.left, size.w), right: pct(edges.right, size.w) };
  // A larger, invisible area around each corner makes it easy to catch with a finger.
  const handle = "absolute grid size-8 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center before:size-4 before:rounded-sm before:border-2 before:border-cta before:bg-card before:content-['']";

  return (
    <div className="mx-auto w-full max-w-md">
      <div ref={box} className="relative select-none bg-white shadow-sm ring-1 ring-black/10" style={{ aspectRatio: `${size.w} / ${size.h}` }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Page ${page}`} draggable={false} className="absolute inset-0 size-full" />
        ) : (
          <LoaderCircle aria-label="Drawing the page" className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 animate-spin text-zinc-500" />
        )}
        {/* Dim what's cut off. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bg-zinc-900/45" style={{ height: inside.top }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 bg-zinc-900/45" style={{ height: inside.bottom }} />
        <div aria-hidden="true" className="pointer-events-none absolute left-0 bg-zinc-900/45" style={{ top: inside.top, bottom: inside.bottom, width: inside.left }} />
        <div aria-hidden="true" className="pointer-events-none absolute right-0 bg-zinc-900/45" style={{ top: inside.top, bottom: inside.bottom, width: inside.right }} />
        <div role="presentation" className="absolute cursor-move border-2 border-cta" style={{ top: inside.top, bottom: inside.bottom, left: inside.left, right: inside.right }} onPointerDown={down("move")}>
          {(["nw", "ne", "sw", "se"] as const).map((c) => (
            <span
              key={c}
              role="presentation"
              onPointerDown={down(c)}
              className={cn(handle, c === "nw" || c === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize")}
              style={{ left: c[1] === "w" ? 0 : "100%", top: c[0] === "n" ? 0 : "100%" }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
