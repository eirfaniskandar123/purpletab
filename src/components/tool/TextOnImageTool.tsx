"use client";

import { Download, LoaderCircle, Plus, SquareSplitHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { type Box, drawTextLayer, loadFonts, type TextFont, type TextLayer, type TextStyle } from "@/lib/image/text";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { CanvasCompare } from "./CompareView";
import { ContinueWith, FileBar, ImageIntake, baseName, outputFormat, useSingleImage } from "./SingleImage";

const VIEW_MAX = 1400;
const MAX_LAYERS = 6;
let nextId = 1;

const layer = (text: string, y: number, extra: Partial<TextLayer> = {}): TextLayer => ({
  id: nextId++,
  text,
  x: 0.5,
  y,
  size: 9,
  colour: "#ffffff",
  accent: "#000000",
  font: "bold",
  style: "outline",
  caps: true,
  ...extra,
});

/** The image with every text layer, at `scale` of full size. Returns the canvas and each layer's box. */
function render(base: HTMLCanvasElement, layers: TextLayer[], scale = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(base.width * scale));
  c.height = Math.max(1, Math.round(base.height * scale));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(base, 0, 0, c.width, c.height);
  const boxes = layers.map((l) => drawTextLayer(x, l, c.width, c.height));
  return { canvas: c, boxes };
}

export function TextOnImageTool() {
  const accept = getTool("text-on-image")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [loadError, setLoadError] = useState("");
  const [layers, setLayers] = useState<TextLayer[]>(() => [layer("Top text", 0.1), layer("Bottom text", 0.9)]);
  const [current, setCurrent] = useState(0);
  const [fontsReady, setFontsReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [compare, setCompare] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);
  const boxes = useRef<(Box | null)[]>([]);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);

  useEffect(() => {
    loadFonts().finally(() => setFontsReady(true));
  }, []);

  useEffect(() => {
    setBase(null);
    setLoadError("");
    if (!file) return;
    let alive = true;
    fileToCanvas(file, 6000)
      .then((c) => alive && setBase(c))
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  const i = Math.min(current, layers.length - 1);
  const sel = layers[i];

  useEffect(() => {
    const out = view.current;
    if (!base || !out || !fontsReady) return;
    const k = Math.min(1, VIEW_MAX / Math.max(base.width, base.height));
    const r = render(base, layers, k);
    out.width = r.canvas.width;
    out.height = r.canvas.height;
    const x = out.getContext("2d")!;
    x.drawImage(r.canvas, 0, 0);
    boxes.current = r.boxes;
    const b = r.boxes[i];
    if (b) {
      x.save();
      x.setLineDash([8, 6]);
      x.lineWidth = Math.max(2, out.width / 600);
      x.strokeStyle = "#ff6b2c";
      x.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
      x.restore();
    }
    // `compare`: the canvas comes back when Compare is turned off, and needs drawing again.
  }, [base, layers, i, fontsReady, compare]);

  const setLayer = (patch: Partial<TextLayer>) => setLayers((all) => all.map((l, n) => (n === i ? { ...l, ...patch } : l)));

  const toView = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  }, []);

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toView(e);
    const c = e.currentTarget;
    // Pick the top-most layer under the pointer.
    for (let n = boxes.current.length - 1; n >= 0; n--) {
      const b = boxes.current[n];
      if (b && p.x >= b.x - 10 && p.x <= b.x + b.w + 10 && p.y >= b.y - 10 && p.y <= b.y + b.h + 10) {
        setCurrent(n);
        c.setPointerCapture(e.pointerId);
        const l = layers[n];
        drag.current = { id: l.id, dx: l.x * c.width - p.x, dy: l.y * c.height - p.y };
        return;
      }
    }
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toView(e);
    const c = e.currentTarget;
    const nx = Math.min(1, Math.max(0, (p.x + d.dx) / c.width));
    const ny = Math.min(1, Math.max(0, (p.y + d.dy) / c.height));
    setLayers((all) => all.map((l) => (l.id === d.id ? { ...l, x: nx, y: ny } : l)));
  };

  const fmt = file ? outputFormat(file) : { mime: "image/png", ext: "png" };
  const name = file ? `${baseName(file)}-text.${fmt.ext}` : "";
  const make = async () => new File([await canvasToBlob(render(base!, layers).canvas, fmt.mime, 0.92)], name, { type: fmt.mime });

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a photo or meme picture" />;

  const empty = !layers.some((l) => l.text.trim());
  if (empty && compare) setCompare(false);
  const comparing = compare && !empty && !!base && fontsReady;
  const k = base ? Math.min(1, VIEW_MAX / Math.max(base.width, base.height)) : 1;
  return (
    <div className="flex flex-col gap-6">
      <FileBar file={file} detail={base ? `${base.width} × ${base.height}` : "Opening…"} onReset={reset} />
      {loadError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {loadError}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Image" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-3">
          <div className="grid min-h-64 place-items-center overflow-hidden rounded-2xl border border-border bg-checker">
            {comparing ? (
              <CanvasCompare
                width={Math.round(base.width * k)}
                height={Math.round(base.height * k)}
                maxHeight={640}
                className="rounded-none"
                label="Your image, before and after"
                draw={(b, a) => {
                  for (const [c, src] of [[b, render(base, [], k).canvas], [a, render(base, layers, k).canvas]] as const) {
                    c.width = src.width;
                    c.height = src.height;
                    c.getContext("2d")!.drawImage(src, 0, 0);
                  }
                }}
              />
            ) : base ? (
              <canvas
                ref={view}
                aria-label="Preview of your image with text. Drag a text to move it."
                className="block h-auto max-h-[70vh] w-auto max-w-full cursor-move touch-none"
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              />
            ) : (
              !loadError && <LoaderCircle aria-label="Opening image" className="size-6 animate-spin text-muted-foreground" />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <p className="text-center text-sm text-muted-foreground">
              {comparing ? "Drag across the picture to compare. Turn off Compare to move the texts." : "Drag a text on the picture to move it."}
            </p>
            {!empty && base && (
              <Button variant="outline" size="sm" aria-pressed={comparing} onClick={() => setCompare((c) => !c)}>
                <SquareSplitHorizontal /> {comparing ? "Comparing" : "Compare"}
              </Button>
            )}
          </div>
        </section>

        <aside aria-label="Text settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section
            title="Texts"
            aside={
              <Button
                variant="outline"
                size="sm"
                disabled={layers.length >= MAX_LAYERS}
                onClick={() => {
                  setLayers([...layers, layer("Your text", 0.5, { caps: false, style: "box", accent: "#000000", size: 6 })]);
                  setCurrent(layers.length);
                }}
              >
                <Plus /> Add
              </Button>
            }
          >
            {layers.length > 0 && (
              <div role="group" aria-label="Texts" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
                {layers.map((l, n) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={n === i}
                    onClick={() => setCurrent(n)}
                    className={cn(
                      "h-8 min-w-0 flex-1 truncate rounded-md px-2 text-[13px] font-medium transition",
                      n === i ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Text {n + 1}
                  </button>
                ))}
              </div>
            )}
          </Section>
          {sel ? (
            <>
              <Section
                title={`Text ${i + 1}`}
                aside={
                  <Button variant="ghost" size="sm" onClick={() => setLayers(layers.filter((_, n) => n !== i))}>
                    <X /> Remove
                  </Button>
                }
              >
                <Textarea aria-label={`Text ${i + 1}`} value={sel.text} onChange={(e) => setLayer({ text: e.target.value })} className="min-h-20 font-sans text-[15px]" />
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="toi-caps">All capitals</Label>
                  <Switch id="toi-caps" checked={sel.caps} onCheckedChange={(caps) => setLayer({ caps })} />
                </div>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Place">
                  {(
                    [
                      ["Top", 0.08],
                      ["Middle", 0.5],
                      ["Bottom", 0.92],
                    ] as const
                  ).map(([label, y]) => (
                    <Button key={label} variant="outline" size="sm" onClick={() => setLayer({ x: 0.5, y })}>
                      {label}
                    </Button>
                  ))}
                </div>
              </Section>
              <Section title="Look">
                <Segmented<TextFont>
                  label="Font"
                  value={sel.font}
                  options={[
                    { value: "bold", label: "Bold" },
                    { value: "regular", label: "Regular" },
                    { value: "mono", label: "Mono" },
                  ]}
                  onChange={(font) => setLayer({ font })}
                />
                <Segmented<TextStyle>
                  label="Style"
                  value={sel.style}
                  options={[
                    { value: "outline", label: "Outline" },
                    { value: "shadow", label: "Shadow" },
                    { value: "box", label: "Box" },
                    { value: "plain", label: "Plain" },
                  ]}
                  onChange={(style) => setLayer({ style })}
                />
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Size</span>
                    <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{sel.size}</span>
                  </div>
                  <Slider aria-label="Size" min={2} max={25} step={0.5} value={[sel.size]} onValueChange={([size]) => setLayer({ size })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium">Text colour</span>
                  <ColourField label="Text colour" value={sel.colour} onChange={(colour) => setLayer({ colour })} />
                </div>
                {sel.style !== "plain" && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium">{sel.style === "box" ? "Box colour" : sel.style === "shadow" ? "Shadow colour" : "Outline colour"}</span>
                    <ColourField label="Outline, shadow or box colour" value={sel.accent} onChange={(accent) => setLayer({ accent })} />
                  </div>
                )}
              </Section>
            </>
          ) : (
            <p className="border-t border-border px-5 py-4 text-sm text-muted-foreground">No texts yet. Press Add to put one on the picture.</p>
          )}
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button
              size="lg"
              disabled={!base || empty || saving}
              onClick={async () => {
                setSaving(true);
                try {
                  downloadBlob(await make(), name);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? <LoaderCircle className="animate-spin" /> : <Download />} Download
            </Button>
            <p className="text-xs text-muted-foreground">Saved at full size as {fmt.ext.toUpperCase()}.</p>
          </div>
        </aside>
      </div>
      {base && !empty && <ContinueWith slugs={["compress-image", "social-media-sizes"]} make={make} />}
    </div>
  );
}
