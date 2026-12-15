"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Download, Eye, FileWarning, Info, LoaderCircle, MapPin, RotateCcw, ShieldCheck, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { ToolTile } from "@/components/site/ToolTile";
import { Button } from "@/components/ui/button";
import { fileType, inspect, isHeic } from "@/lib/image/decode";
import { downloadBlob, processFile, zipFiles, type Processed } from "@/lib/image/process";
import { clearHandoff, readHandoff, setHandoff } from "@/lib/store/handoff";
import { scrollToTop, stagger } from "@/lib/motion";
import { cn, formatBytes } from "@/lib/utils";
import { IMAGE_TOOLS } from "@/tools/image-tools";
import { borderBox } from "@/lib/image/pipeline";
import type { ImageJob } from "@/lib/image/types";
import { getTool } from "@/tools/registry";
import { CompareView } from "./CompareView";
import { Dropzone } from "./Dropzone";
import { checkImages } from "./file-check";

const MAX_FILES = 50;
const NO_TYPES: string[] = [];
const MAX_BYTES = 50 * 1024 * 1024;

interface Item {
  id: string;
  file: File;
  url: string;
  width?: number;
  height?: number;
  /** Hidden data found (remove-metadata only). null = still scanning. */
  meta?: string[] | null;
}

async function scanMetadata(file: File): Promise<string[]> {
  const { default: exifr } = await import("exifr");
  try {
    // Only privacy-relevant blocks. PNG/JPEG headers (size, bit depth) and colour profiles are not personal data.
    const seg = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      xmp: true,
      iptc: true,
      icc: false,
      ihdr: false,
      jfif: false,
      mergeOutput: false,
      translateValues: false,
    });
    if (!seg) return [];
    const m: Record<string, unknown> = { ...seg.ifd0, ...seg.exif, ...seg.gps, ...seg.iptc, ...(typeof seg.xmp === "object" ? seg.xmp : {}) };
    const found: string[] = [];
    if (m.GPSLatitude !== undefined || m.latitude !== undefined) found.push("GPS location");
    if (m.Make || m.Model) found.push(`Camera${m.Model ? `: ${String(m.Model).trim()}` : m.Make ? `: ${String(m.Make).trim()}` : ""}`);
    if (m.LensModel) found.push("Lens");
    if (m.DateTimeOriginal || m.CreateDate || m.ModifyDate || m.DateTime) found.push("Date taken");
    if (m.ExposureTime || m.FNumber || m.ISO) found.push("Camera settings");
    if (m.Software) found.push("Software");
    if (m.Artist || m.Copyright || m.creator || m.Byline) found.push("Author");
    if (m.ImageDescription || m.UserComment || m.description) found.push("Comments");
    if (!found.length && (seg.xmp || seg.iptc || (seg.exif && Object.keys(seg.exif).length))) found.push("Other metadata");
    return found;
  } catch {
    return [];
  }
}

export function ToolShell({ slug }: { slug: string }) {
  const tool = getTool(slug)!;
  const cfg = IMAGE_TOOLS[slug];
  const router = useRouter();
  const accept = tool.accept ?? NO_TYPES;

  const [items, setItems] = useState<Item[]>([]);
  const [opts, setOpts] = useState(cfg.defaults);
  const [rejected, setRejected] = useState<string[]>([]);
  const [phase, setPhase] = useState<"edit" | "working" | "done">("edit");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<Processed[]>([]);
  const [zipping, setZipping] = useState(false);
  /** The image the live preview shows (tools with `preview`). */
  const [activeId, setActiveId] = useState<string | null>(null);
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
      if (ok.length > room) bad.push(`Only ${MAX_FILES} files at a time, so ${ok.length - room} were skipped`);
      const next: Item[] = ok.slice(0, room).map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        // HEIC can only be shown after decoding, so its preview arrives with the size.
        url: isHeic(file) ? "" : URL.createObjectURL(file),
        meta: cfg.scanMetadata ? null : undefined,
      }));
      count.current += next.length;
      setRejected(bad);
      setPhase("edit");
      setItems((prev) => [...prev, ...next]);
      for (const it of next) {
        inspect(it.file)
          .then(({ preview, ...d }) => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, ...d, url: preview ?? x.url } : x))))
          .catch(() => {
            setRejected((r) => [...r, `${it.file.name}: couldn't read this image`]);
            setItems((all) => all.filter((x) => x.id !== it.id));
          });
        if (cfg.scanMetadata) scanMetadata(it.file).then((meta) => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, meta } : x))));
      }
    },
    [accept, cfg.scanMetadata],
  );

  // Files handed over from the home page or another tool.
  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const handed = readHandoff();
    if (handed.length) {
      clearHandoff();
      addFiles(handed);
    }
  }, [addFiles]);

  const remove = (id: string) =>
    setItems((all) => {
      const it = all.find((x) => x.id === id);
      if (it?.url) URL.revokeObjectURL(it.url);
      return all.filter((x) => x.id !== id);
    });

  const reset = () => {
    items.forEach((it) => it.url && URL.revokeObjectURL(it.url));
    setItems([]);
    setResults([]);
    setRejected([]);
    setPhase("edit");
  };

  async function run() {
    setPhase("working");
    setProgress({ done: 0, total: items.length });
    const job = cfg.job(opts);
    const out: Processed[] = [];
    for (const it of items) {
      out.push(await processFile(it.file, job, { suffix: cfg.suffix, keepIfLarger: cfg.keepIfLarger }));
      setProgress({ done: out.length, total: items.length });
    }
    setResults(out);
    setPhase("done");
    scrollToTop();
  }

  const totals = useMemo(() => {
    const ok = results.filter((r) => !r.error);
    const before = ok.reduce((a, r) => a + r.original.size, 0);
    const after = ok.reduce((a, r) => a + r.blob.size, 0);
    return { ok, before, after, saved: before > 0 ? 1 - after / before : 0 };
  }, [results]);

  async function downloadAll() {
    if (totals.ok.length === 1) return downloadBlob(totals.ok[0].blob, totals.ok[0].name);
    setZipping(true);
    try {
      downloadBlob(await zipFiles(totals.ok.map((r) => ({ name: r.name, blob: r.blob }))), `localtab-${slug}.zip`);
    } finally {
      setZipping(false);
    }
  }

  function continueWith(nextSlug: string) {
    setHandoff(totals.ok.map((r) => new File([r.blob], r.name, { type: r.mime, lastModified: Date.now() })));
    router.push(`/${nextSlug}`);
  }

  const activeIndex = Math.max(0, items.findIndex((it) => it.id === activeId));

  // ---------- Result screen ----------
  if (phase === "done") {
    const job = cfg.job(opts);
    const pairs = totals.ok
      .filter((r) => !r.kept && r.mime !== "image/svg+xml" && !isHeic(r.original))
      .map((r) => ({ r, item: items.find((i) => i.file === r.original) }))
      .filter((p): p is { r: Processed; item: Item & { width: number; height: number } } => !!p.item?.width && !!p.item.height && !!placeBefore(p.item.width, p.item.height!, p.r, job));
    const fellBack = totals.ok.some((r) => r.fellBack);
    const kept = totals.ok.filter((r) => r.kept).length;
    const over = totals.ok.filter((r) => r.overBudget).length;
    const failed = results.filter((r) => r.error);
    const next = (tool.next ?? []).map(getTool).filter((t) => t && t.status === "live" && t.kind === "image");
    return (
      <div className="fade-in flex flex-col gap-8">
        <section className="motion-enter flex flex-col items-center gap-4 text-center">
          <span className="motion-pop grid size-16 place-items-center rounded-full bg-success-background text-success shadow-[0_0_40px_var(--glow)]">
            <ShieldCheck aria-hidden="true" className="size-8" />
          </span>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {totals.saved > 0.01
              ? `Done. Your images are ${Math.round(totals.saved * 100)}% smaller.`
              : `Done. ${totals.ok.length} ${totals.ok.length === 1 ? "image is" : "images are"} ready.`}
          </h2>
          <p className="text-muted-foreground">
            {totals.ok.length} {totals.ok.length === 1 ? "file" : "files"} · {formatBytes(totals.before)} → {formatBytes(totals.after)}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={downloadAll} disabled={!totals.ok.length || zipping}>
              {zipping ? <LoaderCircle className="animate-spin" /> : <Download />}
              {totals.ok.length > 1 ? "Download all (ZIP)" : "Download"}
            </Button>
            <Button size="lg" variant="outline" onClick={() => setPhase("edit")}>
              Change settings
            </Button>
            <Button size="lg" variant="ghost" onClick={reset}>
              <RotateCcw /> Start over
            </Button>
          </div>
        </section>

        {(fellBack || kept > 0 || over > 0 || failed.length > 0) && (
          <ul style={stagger(1)} className="motion-enter flex flex-col gap-2 text-sm">
            {fellBack && (
              <li className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                This browser can&apos;t create WebP files, so they were saved as PNG. Chrome, Edge and Firefox can create WebP.
              </li>
            )}
            {kept > 0 && (
              <li className="flex gap-2 rounded-lg border border-border bg-muted p-3 text-muted-foreground">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {kept} {kept === 1 ? "file was" : "files were"} already well optimized, so the original was kept instead of making it bigger.
              </li>
            )}
            {over > 0 && (
              <li className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {over} {over === 1 ? "file is" : "files are"} still over the target size. Try WebP, or resize the image first.
              </li>
            )}
            {failed.map((f) => (
              <li key={f.id} className="flex gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-red-700 dark:text-red-200">
                <FileWarning aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {f.original.name}: {f.error}
              </li>
            ))}
          </ul>
        )}

        {pairs.length > 0 && (
          <div style={stagger(2)} className="motion-enter">
            <ResultCompare pairs={pairs} job={job} />
          </div>
        )}

        <section aria-labelledby="files-heading" style={stagger(3)} className="motion-enter overflow-hidden rounded-xl border border-border bg-card">
          <h3 id="files-heading" className="border-b border-border px-5 py-3.5 text-sm font-semibold">
            Files
          </h3>
          <ul>
            {totals.ok.map((r, i) => {
              const pct = r.original.size ? Math.round((1 - r.blob.size / r.original.size) * 100) : 0;
              return (
                <li key={r.id} style={stagger(i + 4)} className="motion-enter flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-5 py-3 transition-colors duration-200 last:border-0 hover:bg-muted/40">
                  <span className="flex min-w-0 flex-[1_1_220px] flex-col">
                    <span className="truncate text-sm font-medium">{r.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {r.width} × {r.height} · {formatBytes(r.original.size)} → {formatBytes(r.blob.size)}
                    </span>
                  </span>
                  {r.kept ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Original kept</span>
                  ) : (
                    pct !== 0 && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold",
                          pct > 0 ? "bg-success-background text-success" : "bg-muted text-muted-foreground",
                        )}
                      >
                        {pct > 0 ? `−${pct}%` : `+${-pct}%`}
                      </span>
                    )
                  )}
                  <Button variant="outline" size="icon" aria-label={`Download ${r.name}`} onClick={() => downloadBlob(r.blob, r.name)}>
                    <Download />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>

        {next.length > 0 && (
          <section aria-labelledby="next-heading" style={stagger(5)} className="motion-enter flex flex-col gap-3">
            <div>
              <h3 id="next-heading" className="text-lg font-semibold">
                Continue with these images
              </h3>
              <p className="text-sm text-muted-foreground">Your results go straight into the next tool. No re-upload.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {next.map((t) => (
                <button
                  key={t!.slug}
                  type="button"
                  onClick={() => continueWith(t!.slug)}
                  className="motion-lift group flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left"
                >
                  <ToolTile icon={t!.icon} />
                  <span className="font-semibold">{t!.name}</span>
                  <ArrowRight aria-hidden="true" className="ml-auto size-4 text-muted-foreground transition-transform duration-200 ease-smooth group-hover:translate-x-1 group-hover:text-primary" />
                </button>
              ))}
            </div>
          </section>
        )}
        <AdSlot id="export" />
      </div>
    );
  }

  // ---------- Upload + settings ----------
  const totalSize = items.reduce((a, it) => a + it.file.size, 0);
  const files = items.map((it) => it.file);
  return (
    <div className="flex flex-col gap-4">
      {rejected.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          {rejected.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {items.length === 0 ? (
        <Dropzone accept={accept} onFiles={addFiles} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Your files" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {items.length} {items.length === 1 ? "image" : "images"}
                </p>
                <p className="text-sm text-muted-foreground">{formatBytes(totalSize)} in total</p>
              </div>
              <Button variant="ghost" onClick={reset} disabled={phase === "working"}>
                Clear all
              </Button>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
              {items.map((it, i) => {
                const pickable = cfg.preview && items.length > 1;
                const on = pickable && i === activeIndex;
                return (
                <li
                  key={it.id}
                  style={stagger(i)}
                  className={cn("motion-pop overflow-hidden rounded-xl border border-border bg-background", on && "border-primary ring-2 ring-primary/40")}
                >
                  <div className="relative grid aspect-[4/3] place-items-center bg-checker">
                    {it.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.url} alt="" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Opening photo…
                      </span>
                    )}
                    {pickable && (
                      <button
                        type="button"
                        aria-label={`Preview ${it.file.name}`}
                        aria-pressed={on}
                        onClick={() => setActiveId(it.id)}
                        className="absolute inset-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      />
                    )}
                    {on && (
                      <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                        <Eye aria-hidden="true" className="size-3.5" /> Previewing
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(it.id)}
                      disabled={phase === "working"}
                      aria-label={`Remove ${it.file.name}`}
                      className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg bg-card/90 text-muted-foreground transition-[color,transform] duration-200 hover:scale-110 hover:text-foreground active:scale-95"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-1 px-3 py-2.5">
                    <span className="truncate text-sm font-medium" title={it.file.name}>
                      {it.file.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {it.width ? `${it.width} × ${it.height} · ` : ""}
                      {formatBytes(it.file.size)}
                    </span>
                    {it.meta !== undefined && (
                      <span className="flex flex-wrap gap-1 pt-1">
                        {it.meta === null ? (
                          <span className="text-xs text-muted-foreground">Checking…</span>
                        ) : it.meta.length === 0 ? (
                          <span className="text-xs text-success">No hidden data found</span>
                        ) : (
                          it.meta.map((m) => (
                            <span key={m} className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] text-amber-800 dark:text-amber-200">
                              {m === "GPS location" && <MapPin aria-hidden="true" className="size-3" />}
                              {m}
                            </span>
                          ))
                        )}
                      </span>
                    )}
                  </div>
                </li>
                );
              })}
            </ul>
            {cfg.preview && items.length > 1 && <p className="-mt-1 text-xs text-muted-foreground">Click a photo to see it in the preview. Your settings go on every photo.</p>}
            <Dropzone accept={accept} onFiles={addFiles} compact />
          </section>

          <aside aria-label="Settings" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
            <cfg.Options value={opts} onChange={setOpts} files={files} active={activeIndex} onActive={(i) => setActiveId(items[i]?.id ?? null)} />
            <div className="flex flex-col gap-3 border-t border-border p-5">
              {phase === "working" && (
                <div className="flex flex-col gap-2" role="status" aria-live="polite">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Working on your files…</span>
                    <span>
                      {progress.done} / {progress.total}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary shadow-[0_0_12px_var(--glow)] transition-[width] duration-300 ease-smooth"
                      style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              <Button size="lg" onClick={run} disabled={phase === "working" || !items.length || items.some((i) => !i.width)}>
                {phase === "working" ? <LoaderCircle className="animate-spin" /> : null}
                {cfg.action} {items.length} {items.length === 1 ? "image" : "images"}
                {phase !== "working" && <ArrowRight />}
              </Button>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck aria-hidden="true" className="size-3.5" /> Processed on your device. Nothing is uploaded.
              </p>
            </div>
          </aside>
        </div>
      )}
      {items.length === 0 && (
        <p className="text-center text-sm text-muted-foreground">
          Need something else?{" "}
          <Link href="/" className="font-medium text-primary hover:underline">
            See all tools
          </Link>
        </p>
      )}
    </div>
  );
}

/**
 * Where the original sits inside the result, as shares of the result's box, so the two line up under the compare line.
 * A border puts the photo in the middle of its frame; the same shape just fills the box. Anything else (a crop, a turn)
 * can't be lined up, so it isn't compared.
 */
function placeBefore(w: number, h: number, r: Processed, job: ImageJob): { left: number; top: number; width: number; height: number } | null {
  if (job.border) {
    const b = borderBox(w, h, job.border);
    if (b.width !== r.width || b.height !== r.height) return null;
    return { left: b.x / b.width, top: b.y / b.height, width: w / b.width, height: h / b.height };
  }
  return Math.abs(w / h - r.width / r.height) < 0.01 ? { left: 0, top: 0, width: 1, height: 1 } : null;
}

function ResultCompare({ pairs, job }: { pairs: { r: Processed; item: Item & { width: number; height: number } }[]; job: ImageJob }) {
  const [at, setAt] = useState(0);
  const { r, item } = pairs[Math.min(at, pairs.length - 1)];
  const place = placeBefore(item.width, item.height, r, job)!;
  const after = useMemo(() => URL.createObjectURL(r.blob), [r.blob]);
  useEffect(() => () => URL.revokeObjectURL(after), [after]);
  const n = pairs.length;
  return (
    <section aria-label={`Before and after: ${r.name}`} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">Before and after · {r.name}</p>
          <p className="text-xs text-muted-foreground">
            Drag across the picture to compare · {formatBytes(item.file.size)} → {formatBytes(r.blob.size)}
          </p>
        </div>
        {n > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">
              {at + 1} of {n}
            </span>
            <Button variant="outline" size="icon" aria-label="Previous image" onClick={() => setAt((at - 1 + n) % n)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon" aria-label="Next image" onClick={() => setAt((at + 1) % n)}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      <CompareView
        key={r.id}
        width={r.width}
        height={r.height}
        label={`Compare ${r.name} before and after`}
        after={
          // eslint-disable-next-line @next/next/no-img-element
          <img src={after} alt={`After: ${r.name}`} draggable={false} className="block size-full" />
        }
        before={
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.url}
            alt={`Before: ${item.file.name}`}
            draggable={false}
            className="absolute block"
            style={{ left: `${place.left * 100}%`, top: `${place.top * 100}%`, width: `${place.width * 100}%`, height: `${place.height * 100}%` }}
          />
        }
      />
    </section>
  );
}
