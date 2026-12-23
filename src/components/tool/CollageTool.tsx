"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { cellRects, type Layout, LAYOUTS, layoutFor, placeIn, type Rect } from "@/lib/image/collage";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { Dropzone } from "./Dropzone";
import { ImageStrip, Rejected, useImageList } from "./ImageList";

const MAX = 9;
const SHAPES = {
  square: { label: "Square", w: 2000, h: 2000 },
  portrait: { label: "4:5", w: 1600, h: 2000 },
  landscape: { label: "3:2", w: 2400, h: 1600 },
  story: { label: "9:16", w: 1125, h: 2000 },
} as const;
type Shape = keyof typeof SHAPES;

function roundedClip(x: CanvasRenderingContext2D, r: Rect, radius: number) {
  const k = Math.min(radius, r.w / 2, r.h / 2);
  x.beginPath();
  x.moveTo(r.x + k, r.y);
  x.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, k);
  x.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, k);
  x.arcTo(r.x, r.y + r.h, r.x, r.y, k);
  x.arcTo(r.x, r.y, r.x + r.w, r.y, k);
  x.closePath();
  x.clip();
}

function LayoutIcon({ layout }: { layout: Layout }) {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden="true">
      {layout.cells.map(([x, y, w, h], i) => (
        <rect key={i} x={x * 40 + 1.5} y={y * 40 + 1.5} width={w * 40 - 3} height={h * 40 - 3} rx="2" className="fill-current opacity-70" />
      ))}
    </svg>
  );
}

export function CollageTool() {
  const accept = getTool("collage")!.accept!;
  const list = useImageList(accept, MAX);
  const { items } = list;
  const [layout, setLayout] = useState<Layout>(LAYOUTS[0]);
  const [shape, setShape] = useState<Shape>("square");
  const [gap, setGap] = useState(24);
  const [radius, setRadius] = useState(16);
  const [bg, setBg] = useState("#ffffff");
  const [loaded, setLoaded] = useState(0);
  const [saving, setSaving] = useState(false);
  const canvases = useRef(new Map<string, HTMLCanvasElement>());
  const view = useRef<HTMLCanvasElement>(null);

  // Pick a layout that fits the number of photos whenever that number changes.
  useEffect(() => {
    if (items.length) setLayout(layoutFor(items.length));
  }, [items.length]);

  // Open each photo once, at up to 2400 px, and keep it for the preview and the download.
  useEffect(() => {
    let alive = true;
    for (const it of items)
      if (!canvases.current.has(it.id))
        fileToCanvas(it.file, 2400)
          .then((c) => {
            if (!alive) return;
            canvases.current.set(it.id, c);
            setLoaded((n) => n + 1);
          })
          .catch(() => {});
    return () => {
      alive = false;
    };
  }, [items]);

  const draw = (scale: number, placeholders: boolean) => {
    const { w, h } = SHAPES[shape];
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    const x = c.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    x.fillStyle = bg;
    x.fillRect(0, 0, c.width, c.height);
    const cells = cellRects(layout, c.width, c.height, gap * scale);
    cells.forEach((cell, i) => {
      const img = items[i] && canvases.current.get(items[i].id);
      x.save();
      roundedClip(x, cell, radius * scale);
      if (img) {
        const p = placeIn(img.width, img.height, cell, "fill");
        x.drawImage(img, p.x, p.y, p.w, p.h);
      } else if (placeholders) {
        x.fillStyle = "rgba(128,128,128,0.18)";
        x.fillRect(cell.x, cell.y, cell.w, cell.h);
      }
      x.restore();
    });
    return c;
  };

  useEffect(() => {
    const out = view.current;
    if (!out || !items.length) return;
    const r = draw(900 / Math.max(SHAPES[shape].w, SHAPES[shape].h), true);
    out.width = r.width;
    out.height = r.height;
    out.getContext("2d")!.drawImage(r, 0, 0);
    // draw reads the current settings; these are everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, layout, shape, gap, radius, bg, loaded]);

  if (!items.length)
    return (
      <div className="flex flex-col gap-3">
        <Rejected items={list.rejected} />
        <Dropzone accept={accept} onFiles={list.add} title="Drop 2 to 9 photos" hint="JPG, PNG, WebP, HEIC and more · 50 MB each · or paste with Ctrl + V" />
      </div>
    );

  const cellsCount = layout.cells.length;
  const allLoaded = items.every((it) => canvases.current.has(it.id));
  const note =
    items.length < cellsCount
      ? `Add ${cellsCount - items.length} more ${cellsCount - items.length === 1 ? "photo" : "photos"} to fill this layout, or pick a smaller one.`
      : items.length > cellsCount
        ? `This layout holds ${cellsCount}, so only the first ${cellsCount} photos are used.`
        : "Use the arrows under the photos to change which goes where.";

  return (
    <div className="flex flex-col gap-4">
      <Rejected items={list.rejected} />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Collage" className="motion-enter flex min-w-0 flex-[999_1_520px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="grid place-items-center rounded-xl bg-surface p-3">
            <canvas ref={view} aria-label="Preview of the collage" className="block h-auto max-h-[60vh] w-auto max-w-full shadow-sm" />
          </div>
          <p className="text-center text-sm text-muted-foreground" role="status">
            {note}
          </p>
          <ImageStrip list={list} accept={accept} max={MAX} disabled={saving} />
        </section>

        <aside aria-label="Collage settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="Layout">
            <div className="grid grid-cols-5 gap-2" role="group" aria-label="Layout">
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-label={l.name}
                  title={l.name}
                  aria-pressed={layout.id === l.id}
                  onClick={() => setLayout(l)}
                  className={cn(
                    "aspect-square rounded-lg border p-1.5 transition",
                    layout.id === l.id ? "border-primary bg-accent text-foreground" : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  <LayoutIcon layout={l} />
                </button>
              ))}
            </div>
          </Section>
          <Section title="Shape">
            <Segmented<Shape> label="Shape" value={shape} options={(Object.keys(SHAPES) as Shape[]).map((s) => ({ value: s, label: SHAPES[s].label }))} onChange={setShape} />
          </Section>
          <Section title="Spacing">
            {(
              [
                ["Gap", gap, setGap, 80],
                ["Rounded corners", radius, setRadius, 80],
              ] as const
            ).map(([label, v, set, max]) => (
              <div key={label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{v}</span>
                </div>
                <Slider aria-label={label} min={0} max={max} step={1} value={[v]} onValueChange={([n]) => set(n)} />
              </div>
            ))}
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Background</span>
              <ColourField label="Background colour" value={bg} onChange={setBg} />
            </div>
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button
              size="lg"
              disabled={!allLoaded || saving}
              onClick={async () => {
                setSaving(true);
                try {
                  downloadBlob(await canvasToBlob(draw(1, false), "image/jpeg", 0.92), "collage.jpg");
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? <LoaderCircle className="animate-spin" /> : <Download />} Download collage
            </Button>
            <p className="text-xs text-muted-foreground">
              A {SHAPES[shape].w} × {SHAPES[shape].h} JPG. Photos are cropped to fill their spaces.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
