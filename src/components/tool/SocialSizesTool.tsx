"use client";

import { ArrowRight, Download, LoaderCircle, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Segmented } from "@/components/ui/segmented";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob, zipFiles } from "@/lib/image/process";
import { SOCIAL_PRESETS, containRect, coverRect, presetFileName, type SocialPreset } from "@/lib/image/social";
import { stagger } from "@/lib/motion";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { FileBar, ImageIntake, baseName, useSingleImage } from "./SingleImage";

type Mode = "fill" | "fit";
type Backdrop = "blur" | "colour";

interface Out {
  preset: SocialPreset;
  name: string;
  blob: Blob;
  url: string;
}

const NETWORKS = [...new Set(SOCIAL_PRESETS.map((p) => p.network))];

/** Scale in halving steps so big reductions stay sharp. */
function stepDown(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dw: number, dh: number): HTMLCanvasElement {
  let cur: HTMLCanvasElement = src;
  let x = sx;
  let y = sy;
  let w = sw;
  let h = sh;
  while (w / 2 >= dw && h / 2 >= dh) {
    const n = document.createElement("canvas");
    n.width = Math.round(w / 2);
    n.height = Math.round(h / 2);
    const c = n.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(cur, x, y, w, h, 0, 0, n.width, n.height);
    cur = n;
    x = 0;
    y = 0;
    w = n.width;
    h = n.height;
  }
  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const c = out.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(cur, x, y, w, h, 0, 0, dw, dh);
  return out;
}

function renderPreset(src: HTMLCanvasElement, p: SocialPreset, o: { mode: Mode; anchor: [number, number]; backdrop: Backdrop; colour: string }) {
  const out = document.createElement("canvas");
  out.width = p.w;
  out.height = p.h;
  const x = out.getContext("2d")!;
  if (o.mode === "fill") {
    const r = coverRect(src.width, src.height, p.w, p.h, o.anchor[0], o.anchor[1]);
    x.drawImage(stepDown(src, r.sx, r.sy, r.sw, r.sh, p.w, p.h), 0, 0);
    return out;
  }
  if (o.backdrop === "colour") {
    x.fillStyle = o.colour;
    x.fillRect(0, 0, p.w, p.h);
  } else {
    // A soft, slightly darkened copy of the image behind it.
    const r = coverRect(src.width, src.height, p.w, p.h);
    const tiny = stepDown(src, r.sx, r.sy, r.sw, r.sh, Math.max(1, Math.round(p.w / 40)), Math.max(1, Math.round(p.h / 40)));
    x.imageSmoothingQuality = "high";
    x.drawImage(tiny, 0, 0, p.w, p.h);
    x.fillStyle = "rgba(0,0,0,0.18)";
    x.fillRect(0, 0, p.w, p.h);
  }
  const d = containRect(src.width, src.height, p.w, p.h, Math.round(Math.min(p.w, p.h) * 0.04));
  x.drawImage(stepDown(src, 0, 0, src.width, src.height, d.dw, d.dh), d.dx, d.dy);
  return out;
}

export function SocialSizesTool() {
  const accept = getTool("social-media-sizes")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [picked, setPicked] = useState<string[]>(SOCIAL_PRESETS.filter((p) => p.common).map((p) => p.id));
  const [mode, setMode] = useState<Mode>("fill");
  const [anchor, setAnchor] = useState<[number, number]>([0.5, 0.5]);
  const [backdrop, setBackdrop] = useState<Backdrop>("blur");
  const [colour, setColour] = useState("#ffffff");
  const [format, setFormat] = useState<"jpg" | "png">("jpg");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [outs, setOuts] = useState<Out[]>([]);
  const [zipping, setZipping] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    setSrc(null);
    setOuts([]);
    setLoadError("");
    if (!file) return;
    let alive = true;
    fileToCanvas(file, 5000)
      .then((c) => alive && setSrc(c))
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(() => () => outs.forEach((o) => URL.revokeObjectURL(o.url)), [outs]);

  const presets = useMemo(() => SOCIAL_PRESETS.filter((p) => picked.includes(p.id)), [picked]);
  const toggle = (id: string) => setPicked((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));

  async function create() {
    if (!src || !file) return;
    setBusy({ done: 0, total: presets.length });
    const mime = format === "jpg" ? "image/jpeg" : "image/png";
    const list: Out[] = [];
    for (const p of presets) {
      const c = renderPreset(src, p, { mode, anchor, backdrop, colour });
      const blob = await canvasToBlob(c, mime, 0.9);
      list.push({ preset: p, name: `${baseName(file)}-${presetFileName(p, format)}`, blob, url: URL.createObjectURL(blob) });
      setBusy({ done: list.length, total: presets.length });
      await new Promise((r) => setTimeout(r, 0));
    }
    setOuts(list);
    setBusy(null);
  }

  async function downloadAll() {
    if (outs.length === 1) return downloadBlob(outs[0].blob, outs[0].name);
    setZipping(true);
    try {
      downloadBlob(await zipFiles(outs.map((o) => ({ name: o.name, blob: o.blob }))), `${baseName(file!)}-social-sizes.zip`);
    } finally {
      setZipping(false);
    }
  }

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop the image to resize for social media" />;

  if (outs.length) {
    const total = outs.reduce((a, o) => a + o.blob.size, 0);
    return (
      <div className="flex flex-col gap-6">
        <section className="motion-enter flex flex-col items-center gap-4 text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Done. {outs.length} sizes are ready.</h2>
          <p className="text-muted-foreground">{formatBytes(total)} in total</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={downloadAll} disabled={zipping}>
              {zipping ? <LoaderCircle className="animate-spin" /> : <Download />} {outs.length > 1 ? "Download all (ZIP)" : "Download"}
            </Button>
            <Button size="lg" variant="outline" onClick={() => setOuts([])}>
              Change settings
            </Button>
            <Button size="lg" variant="ghost" onClick={reset}>
              <RotateCcw /> Start over
            </Button>
          </div>
        </section>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {outs.map((o, i) => (
            <li key={o.preset.id} style={stagger(i)} className="motion-pop flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="grid h-44 place-items-center bg-surface p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.url} alt={`${o.preset.network} ${o.preset.name}`} className="max-h-full max-w-full rounded shadow-md" />
              </div>
              <div className="flex items-center gap-2 border-t border-border px-3 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">
                    {o.preset.network} · {o.preset.name}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {o.preset.w} × {o.preset.h} · {formatBytes(o.blob.size)}
                  </span>
                </span>
                <Button variant="outline" size="icon" aria-label={`Download ${o.preset.network} ${o.preset.name}`} onClick={() => downloadBlob(o.blob, o.name)}>
                  <Download />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <FileBar file={file} detail={src ? `${src.width} × ${src.height}` : "Opening…"} onReset={reset} />
      {loadError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {loadError}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="sizes-heading" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="sizes-heading" className="font-semibold">
              Sizes <span className="font-normal text-muted-foreground">· {picked.length} selected</span>
            </h2>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setPicked(SOCIAL_PRESETS.map((p) => p.id))}>
                Select all
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPicked([])}>
                None
              </Button>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {NETWORKS.map((net) => (
              <fieldset key={net} className="flex flex-col gap-1.5">
                <legend className="mb-1 text-sm font-semibold">{net}</legend>
                {SOCIAL_PRESETS.filter((p) => p.network === net).map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted">
                    <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-[var(--primary)]" />
                    <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center">
                      <span
                        className="rounded-[3px] border border-muted-foreground/50"
                        style={{ width: Math.round(22 * Math.min(1, p.w / p.h)), height: Math.round(22 * Math.min(1, p.h / p.w)) }}
                      />
                    </span>
                    <span className="flex-1 text-sm">{p.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.w}×{p.h}
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </section>

        <aside aria-label="Settings" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="How to fit the image" hint={mode === "fill" ? "Covers each shape and crops the edges." : "Keeps the whole image and fills the space around it."}>
            <Segmented
              label="Fit"
              value={mode}
              options={[
                { value: "fill", label: "Fill (crop)" },
                { value: "fit", label: "Fit (whole image)" },
              ]}
              onChange={setMode}
            />
          </Section>
          {mode === "fill" ? (
            <Section title="Keep this part" hint="Which part stays when the edges are cut.">
              <div className="grid w-36 grid-cols-3 gap-1.5" role="group" aria-label="Part to keep">
                {[0, 0.5, 1].flatMap((y) =>
                  [0, 0.5, 1].map((x) => {
                    const on = anchor[0] === x && anchor[1] === y;
                    const name = `${y === 0 ? "top" : y === 1 ? "bottom" : "middle"} ${x === 0 ? "left" : x === 1 ? "right" : "centre"}`;
                    return (
                      <button
                        key={`${x}-${y}`}
                        type="button"
                        aria-label={name}
                        aria-pressed={on}
                        onClick={() => setAnchor([x, y])}
                        className={cn("size-11 rounded-md border", on ? "border-primary bg-primary shadow-[0_0_14px_var(--glow)]" : "border-border bg-muted hover:bg-border")}
                      />
                    );
                  }),
                )}
              </div>
            </Section>
          ) : (
            <Section title="Background">
              <Segmented
                label="Background"
                value={backdrop}
                options={[
                  { value: "blur", label: "Blurred image" },
                  { value: "colour", label: "Colour" },
                ]}
                onChange={setBackdrop}
              />
              {backdrop === "colour" && (
                <div className="flex items-center gap-3">
                  <ColourField label="Background colour" value={colour} onChange={setColour} />
                </div>
              )}
            </Section>
          )}
          <Section title="Format" hint="JPG for photos. PNG for logos and text, or to keep transparency.">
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
          <div className="flex flex-col gap-3 border-t border-border p-5">
            {busy && (
              <div className="flex flex-col gap-2" role="status" aria-live="polite">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Making sizes…</span>
                  <span>
                    {busy.done} / {busy.total}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary shadow-[0_0_12px_var(--glow)] transition-[width] duration-300 ease-smooth" style={{ width: `${(busy.done / Math.max(1, busy.total)) * 100}%` }} />
                </div>
              </div>
            )}
            <Button size="lg" onClick={create} disabled={!src || !presets.length || !!busy}>
              {busy ? <LoaderCircle className="animate-spin" /> : null}
              Create {presets.length} {presets.length === 1 ? "size" : "sizes"}
              {!busy && <ArrowRight />}
            </Button>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-3.5" /> Made on your device. Nothing is uploaded.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
