"use client";

import { Download, LoaderCircle, SquareSplitHorizontal, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { obscure, rectFrom, type ObscureMode, type Rect } from "@/lib/image/obscure";
import { downloadBlob } from "@/lib/image/process";
import { stagger } from "@/lib/motion";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { CanvasCompare } from "./CompareView";
import { ContinueWith, FileBar, ImageIntake, baseName, outputFormat, useSingleImage } from "./SingleImage";

interface Area extends Rect {
  mode: ObscureMode;
  strength: number;
}

const VIEW_MAX = 1400;

/** Full-size result: the original with every area (or the whole image) hidden. */
function render(base: HTMLCanvasElement, areas: Area[], whole: { on: boolean; mode: ObscureMode; strength: number }, scale = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(base.width * scale));
  c.height = Math.max(1, Math.round(base.height * scale));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(base, 0, 0, c.width, c.height);
  if (whole.on) obscure(x, { x: 0, y: 0, w: c.width, h: c.height }, whole.mode, whole.strength);
  else for (const a of areas) obscure(x, { x: a.x * scale, y: a.y * scale, w: a.w * scale, h: a.h * scale }, a.mode, a.strength);
  return c;
}

export function BlurTool() {
  const accept = getTool("blur-image")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [mode, setMode] = useState<ObscureMode>("pixelate");
  const [strength, setStrength] = useState(60);
  const [whole, setWhole] = useState(false);
  const [drag, setDrag] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [compare, setCompare] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setBase(null);
    setAreas([]);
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

  // Draw the preview: the result at screen size, plus outlines of the areas.
  useEffect(() => {
    const out = view.current;
    if (!base || !out) return;
    const k = Math.min(1, VIEW_MAX / Math.max(base.width, base.height));
    const r = render(base, areas, { on: whole, mode, strength }, k);
    out.width = r.width;
    out.height = r.height;
    const x = out.getContext("2d")!;
    x.drawImage(r, 0, 0);
    const outline = (a: Rect, dashed: boolean) => {
      x.save();
      x.lineWidth = Math.max(2, out.width / 500);
      x.strokeStyle = "#c4b5fd";
      x.shadowColor = "rgba(0,0,0,0.6)";
      x.shadowBlur = 4;
      if (dashed) x.setLineDash([8, 6]);
      x.strokeRect(a.x * k, a.y * k, a.w * k, a.h * k);
      x.restore();
    };
    if (!whole) areas.forEach((a) => outline(a, false));
    if (drag) outline(rectFrom(drag.a, drag.b, base.width, base.height), true);
    // `compare`: the canvas comes back when Compare is turned off, and needs drawing again.
  }, [base, areas, whole, mode, strength, drag, compare]);

  // New strength or mode applies to the areas already drawn too, so one slider controls everything.
  useEffect(() => {
    setAreas((all) => (all.some((a) => a.mode !== mode || a.strength !== strength) ? all.map((a) => ({ ...a, mode, strength })) : all));
  }, [mode, strength]);

  const toImage = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      const W = base?.width ?? 1;
      const H = base?.height ?? 1;
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    },
    [base],
  );

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!base || whole) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toImage(e);
    setDrag({ a: p, b: p });
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drag) setDrag({ a: drag.a, b: toImage(e) });
  };
  const onUp = () => {
    if (!drag || !base) return;
    const r = rectFrom(drag.a, drag.b, base.width, base.height);
    setDrag(null);
    const min = Math.max(base.width, base.height) * 0.01;
    if (r.w >= min && r.h >= min) setAreas((all) => [...all, { ...r, mode, strength }]);
  };

  const fmt = file ? outputFormat(file) : { mime: "image/png", ext: "png" };
  const name = file ? `${baseName(file)}-${mode === "blur" ? "blurred" : "pixelated"}.${fmt.ext}` : "";
  const make = async () => new File([await canvasToBlob(render(base!, areas, { on: whole, mode, strength }), fmt.mime, 0.92)], name, { type: fmt.mime });

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a photo or screenshot" />;

  const nothing = !whole && areas.length === 0;
  // With nothing hidden there is nothing to compare, so the next box is drawn, not compared.
  if (nothing && compare) setCompare(false);
  const comparing = compare && !nothing && !!base;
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
        <section aria-label="Image" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-3">
          <div className="grid min-h-64 place-items-center overflow-hidden rounded-2xl border border-border bg-checker">
            {comparing ? (
              <CanvasCompare
                width={Math.round(base.width * k)}
                height={Math.round(base.height * k)}
                maxHeight={640}
                className="rounded-none"
                label="Your image, before and after"
                draw={(b, a) => {
                  const plain = render(base, [], { on: false, mode, strength }, k);
                  const done = render(base, areas, { on: whole, mode, strength }, k);
                  for (const [c, src] of [[b, plain], [a, done]] as const) {
                    c.width = src.width;
                    c.height = src.height;
                    c.getContext("2d")!.drawImage(src, 0, 0);
                  }
                }}
              />
            ) : base ? (
              <canvas
                ref={view}
                aria-label={whole ? "Preview of the whole image hidden" : "Image preview. Drag to draw a box over what you want to hide."}
                className={`block h-auto max-h-[70vh] w-auto max-w-full touch-none ${whole ? "" : "cursor-crosshair"}`}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={() => setDrag(null)}
              />
            ) : (
              !loadError && <LoaderCircle aria-label="Opening image" className="size-6 animate-spin text-muted-foreground" />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
          <p className="text-center text-sm text-muted-foreground" role="status" aria-live="polite">
            {comparing
              ? "Drag across the image to compare. Turn off Compare to draw more boxes."
              : whole
              ? "The whole image is hidden."
              : areas.length
                ? `${areas.length} ${areas.length === 1 ? "area" : "areas"} hidden. Drag again to add more.`
                : "Drag a box over a face, number plate or text to hide it."}
          </p>
          {!nothing && (
            <Button variant="outline" size="sm" aria-pressed={comparing} onClick={() => setCompare((c) => !c)}>
              <SquareSplitHorizontal /> {comparing ? "Comparing" : "Compare"}
            </Button>
          )}
          </div>
        </section>

        <aside aria-label="Settings" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="Effect">
            <Segmented
              label="Effect"
              value={mode}
              options={[
                { value: "pixelate", label: "Pixelate" },
                { value: "blur", label: "Blur" },
              ]}
              onChange={setMode}
            />
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Strength</span>
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{strength}</span>
              </div>
              <Slider aria-label="Strength" min={5} max={100} step={1} value={[strength]} onValueChange={([v]) => setStrength(v)} />
              <p className="text-xs text-muted-foreground">Use 60 or more for text and number plates, so they can&apos;t be read.</p>
            </div>
          </Section>
          <Section title="Areas">
            <div className="flex items-center justify-between gap-3">
              <span className="flex flex-col gap-0.5">
                <Label htmlFor="whole">Whole image</Label>
                <span className="text-xs text-muted-foreground">Hide everything, for a blurred background</span>
              </span>
              <Switch id="whole" checked={whole} onCheckedChange={setWhole} />
            </div>
            {!whole && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={!areas.length} onClick={() => setAreas((a) => a.slice(0, -1))}>
                  <Undo2 /> Undo last box
                </Button>
                <Button variant="outline" size="sm" disabled={!areas.length} onClick={() => setAreas([])}>
                  <Trash2 /> Clear boxes
                </Button>
              </div>
            )}
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button
              size="lg"
              disabled={!base || nothing || saving}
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
            <p className="text-xs text-muted-foreground">Saved at full size as {fmt.ext.toUpperCase()}. The hidden areas can&apos;t be restored from the file.</p>
          </div>
        </aside>
      </div>
      {base && !nothing && <ContinueWith slugs={["compress-image", "add-watermark"]} make={make} />}
    </div>
  );
}
