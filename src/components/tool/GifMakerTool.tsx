"use client";

import { Download, Film, LoaderCircle, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { placeIn } from "@/lib/image/collage";
import { fileToCanvas } from "@/lib/image/decode";
import { encodeGif, GIF_SIDES, type GifSize, gifFrameSize, MAX_FRAMES } from "@/lib/image/gif";
import { downloadBlob } from "@/lib/image/process";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "./Dropzone";
import { ImageStrip, Rejected, useImageList } from "./ImageList";

type Fit = "fill" | "fit";

export function GifMakerTool() {
  const accept = getTool("gif-maker")!.accept!;
  const list = useImageList(accept, MAX_FRAMES);
  const { items } = list;
  const [size, setSize] = useState<GifSize>("medium");
  const [seconds, setSeconds] = useState(0.5);
  const [fit, setFit] = useState<Fit>("fill");
  const [bg, setBg] = useState("#ffffff");
  const [loop, setLoop] = useState(true);
  const [frame, setFrame] = useState(0);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; w: number; h: number } | null>(null);
  const [error, setError] = useState("");

  // Play the frames in the preview at the chosen speed.
  useEffect(() => {
    if (items.length < 2 || result) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % items.length), seconds * 1000);
    return () => clearInterval(t);
  }, [items.length, seconds, result]);

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  // Any change makes the finished GIF out of date.
  useEffect(() => setResult(null), [items, size, seconds, fit, bg, loop]);

  const first = items[0];
  const dims = first?.width && first.height ? gifFrameSize(first.width, first.height, GIF_SIDES[size]) : null;

  async function make() {
    if (!dims) return;
    setError("");
    setBusy({ done: 0, total: items.length * 2 });
    try {
      const frames: Uint8ClampedArray[] = [];
      for (let i = 0; i < items.length; i++) {
        const img = await fileToCanvas(items[i].file, GIF_SIDES[size] * 2);
        const c = document.createElement("canvas");
        c.width = dims.w;
        c.height = dims.h;
        const x = c.getContext("2d", { willReadFrequently: true })!;
        x.imageSmoothingQuality = "high";
        x.fillStyle = bg;
        x.fillRect(0, 0, dims.w, dims.h);
        const p = placeIn(img.width, img.height, { x: 0, y: 0, w: dims.w, h: dims.h }, fit);
        x.drawImage(img, p.x, p.y, p.w, p.h);
        frames.push(x.getImageData(0, 0, dims.w, dims.h).data);
        setBusy({ done: i + 1, total: items.length * 2 });
      }
      const blob = await encodeGif(frames, dims.w, dims.h, { delay: Math.round(seconds * 1000), loop }, (n) => setBusy({ done: items.length + n, total: items.length * 2 }));
      setResult({ blob, url: URL.createObjectURL(blob), ...dims });
    } catch (e) {
      setError(e instanceof Error ? `Couldn't make the GIF: ${e.message}` : "Couldn't make the GIF.");
    } finally {
      setBusy(null);
    }
  }

  if (!items.length)
    return (
      <div className="flex flex-col gap-3">
        <Rejected items={list.rejected} />
        <Dropzone accept={accept} onFiles={list.add} title="Drop the pictures for your GIF" />
      </div>
    );

  const shown = items[Math.min(frame, items.length - 1)];
  return (
    <div className="flex flex-col gap-4">
      <Rejected items={list.rejected} />
      {error && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="GIF" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="grid place-items-center rounded-xl bg-surface p-3">
            {result ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={result.url} alt="Your finished GIF" className="max-h-[50vh] max-w-full" />
            ) : (
              dims && (
                <div className="relative w-full max-w-md overflow-hidden" style={{ aspectRatio: `${dims.w} / ${dims.h}`, background: bg }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {shown.url && <img src={shown.url} alt="Preview of one frame" className={`absolute inset-0 size-full ${fit === "fill" ? "object-cover" : "object-contain"}`} />}
                </div>
              )
            )}
          </div>
          <p className="text-center text-sm text-muted-foreground" role="status">
            {result
              ? `${result.w} × ${result.h} · ${items.length} frames · ${formatBytes(result.blob.size)}`
              : items.length < 2
                ? "Add at least one more picture to make it move."
                : `${items.length} frames, ${seconds} s each. The frame size follows the first picture.`}
          </p>
          <ImageStrip list={list} accept={accept} max={MAX_FRAMES} disabled={!!busy} />
        </section>

        <aside aria-label="GIF settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="Size" hint={dims ? `${dims.w} × ${dims.h} pixels. Bigger GIFs make much bigger files.` : undefined}>
            <Segmented<GifSize>
              label="Size"
              value={size}
              options={[
                { value: "small", label: "Small" },
                { value: "medium", label: "Medium" },
                { value: "large", label: "Large" },
              ]}
              onChange={setSize}
            />
          </Section>
          <Section title="Speed" aside={<span className="font-mono text-xs text-muted-foreground">{seconds} s per frame</span>}>
            <Slider aria-label="Seconds per frame" min={0.1} max={3} step={0.1} value={[seconds]} onValueChange={([v]) => setSeconds(Math.round(v * 10) / 10)} />
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="gif-loop">Loop for ever</Label>
              <Switch id="gif-loop" checked={loop} onCheckedChange={setLoop} />
            </div>
          </Section>
          <Section title="Pictures of other shapes" hint={fit === "fill" ? "Cropped to fill the frame." : "Shown whole, with the background colour round them."}>
            <Segmented<Fit>
              label="Pictures of other shapes"
              value={fit}
              options={[
                { value: "fill", label: "Fill" },
                { value: "fit", label: "Fit" },
              ]}
              onChange={setFit}
            />
            {fit === "fit" && <ColourField label="Background colour" value={bg} onChange={setBg} />}
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            {busy && (
              <div className="flex flex-col gap-2" role="status" aria-live="polite">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{busy.done <= items.length ? "Preparing frames…" : "Making the GIF…"}</span>
                  <span>{Math.round((busy.done / busy.total) * 100)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${(busy.done / busy.total) * 100}%` }} />
                </div>
              </div>
            )}
            {result ? (
              <>
                <Button size="lg" onClick={() => downloadBlob(result.blob, "animation.gif")}>
                  <Download /> Download GIF
                </Button>
                <Button variant="ghost" onClick={list.clear}>
                  <RotateCcw /> Start over
                </Button>
              </>
            ) : (
              <Button size="lg" onClick={make} disabled={!!busy || !list.ready || items.length < 2}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Film />} Make GIF
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
