"use client";

import { Download, Eye, LoaderCircle, MousePointerClick, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { applyAlpha, buildAlpha, detectBackground, rgbToHex, type Rgb } from "@/lib/image/background";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { stagger } from "@/lib/motion";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { ContinueWith, FileBar, ImageIntake, baseName, useSingleImage } from "./SingleImage";

/** Big photos are worked on at up to this size, so every change previews in a moment. */
const WORK_MAX = 3000;

type Fill = "none" | "white" | "colour";

export function RemoveBgTool() {
  const accept = getTool("remove-background")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [src, setSrc] = useState<{ data: ImageData; w: number; h: number; bg: Rgb } | null>(null);
  const [tolerance, setTolerance] = useState(14);
  const [softness, setSoftness] = useState(25);
  const [global, setGlobal] = useState(false);
  const [seeds, setSeeds] = useState<{ x: number; y: number }[]>([]);
  const [fill, setFill] = useState<Fill>("none");
  const [colour, setColour] = useState("#7c3aed");
  const [showOriginal, setShowOriginal] = useState(false);
  const [loadError, setLoadError] = useState("");
  const view = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setSrc(null);
    setSeeds([]);
    setLoadError("");
    if (!file) return;
    let alive = true;
    fileToCanvas(file, WORK_MAX)
      .then((c) => {
        if (!alive) return;
        const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
        setSrc({ data, w: c.width, h: c.height, bg: detectBackground(data.data, c.width, c.height) });
      })
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  // The cut-out, recomputed when a setting changes (deferred a moment so slider drags stay smooth).
  const [settled, setSettled] = useState({ tolerance, softness, global, seeds });
  useEffect(() => {
    const t = setTimeout(() => setSettled({ tolerance, softness, global, seeds }), 90);
    return () => clearTimeout(t);
  }, [tolerance, softness, global, seeds]);

  const cut = useMemo(() => {
    if (!src) return null;
    const alpha = buildAlpha(src.data.data, src.w, src.h, { background: src.bg, ...settled });
    let removed = 0;
    for (let i = 0; i < alpha.length; i++) if (alpha[i] < 128) removed++;
    return { rgba: applyAlpha(src.data.data, alpha, src.bg), removed: removed / alpha.length };
  }, [src, settled]);

  const fillColour = fill === "white" ? "#ffffff" : fill === "colour" ? colour : null;

  function compose(): HTMLCanvasElement | null {
    if (!src || !cut) return null;
    const layer = document.createElement("canvas");
    layer.width = src.w;
    layer.height = src.h;
    layer.getContext("2d")!.putImageData(new ImageData(cut.rgba as Uint8ClampedArray<ArrayBuffer>, src.w, src.h), 0, 0);
    if (!fillColour) return layer;
    const out = document.createElement("canvas");
    out.width = src.w;
    out.height = src.h;
    const x = out.getContext("2d")!;
    x.fillStyle = fillColour;
    x.fillRect(0, 0, src.w, src.h);
    x.drawImage(layer, 0, 0);
    return out;
  }

  useEffect(() => {
    const out = view.current;
    if (!out || !src) return;
    out.width = src.w;
    out.height = src.h;
    const x = out.getContext("2d")!;
    if (showOriginal || !cut) {
      x.putImageData(src.data, 0, 0);
      return;
    }
    const c = compose();
    x.clearRect(0, 0, src.w, src.h);
    if (c) x.drawImage(c, 0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, cut, showOriginal, fillColour]);

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!src) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * src.w);
    const y = Math.floor(((e.clientY - r.top) / r.height) * src.h);
    setSeeds((s) => [...s, { x, y }]);
  };

  const name = file ? `${baseName(file)}-no-background.png` : "";
  const make = async () => new File([await canvasToBlob(compose()!, "image/png")], name, { type: "image/png" });

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a logo, product photo or screenshot" />;

  const warn = cut && (cut.removed < 0.02 || cut.removed > 0.97);
  return (
    <div className="flex flex-col gap-6">
      <FileBar file={file} detail={src ? `${src.w} × ${src.h}` : "Opening…"} onReset={reset} />
      {loadError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {loadError}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Preview" className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col gap-3">
          <div className="grid min-h-64 place-items-center overflow-hidden rounded-2xl border border-border bg-[conic-gradient(#d4d4d8_25%,#fafafa_0_50%,#d4d4d8_0_75%,#fafafa_0)] bg-[length:18px_18px]">
            {src ? (
              <canvas
                ref={view}
                onClick={onClick}
                aria-label="Preview. Click any leftover background to remove it too."
                className="block h-auto max-h-[70vh] w-auto max-w-full cursor-crosshair"
              />
            ) : (
              !loadError && <LoaderCircle aria-label="Opening image" className="size-6 animate-spin text-zinc-500" />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
            <MousePointerClick aria-hidden="true" className="size-4" />
            <span>Click any background that&apos;s left to remove it too.</span>
            <Button variant="outline" size="sm" disabled={!seeds.length} onClick={() => setSeeds((s) => s.slice(0, -1))}>
              <Undo2 /> Undo click
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-pressed={showOriginal}
              onPointerDown={() => setShowOriginal(true)}
              onPointerUp={() => setShowOriginal(false)}
              onPointerLeave={() => setShowOriginal(false)}
              onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setShowOriginal(true)}
              onKeyUp={() => setShowOriginal(false)}
            >
              <Eye /> Hold to see original
            </Button>
          </div>
          {warn && (
            <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              {cut!.removed < 0.02
                ? "Almost nothing was removed. Raise the tolerance, or click the background in the preview."
                : "Almost everything was removed. Lower the tolerance, or turn off Remove this colour everywhere."}
            </p>
          )}
        </section>

        <aside aria-label="Settings" style={stagger(1)} className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="Background found">
            {src && (
              <div className="flex items-center gap-3">
                <span className="size-9 rounded-lg border border-border" style={{ background: rgbToHex(src.bg) }} />
                <span className="font-mono text-sm">{rgbToHex(src.bg).toUpperCase()}</span>
                <span className="text-xs text-muted-foreground">from the edges of the image</span>
              </div>
            )}
          </Section>
          <Section title="Tolerance" hint="How different a colour can be and still count as background.">
            <div className="flex items-center gap-3">
              <Slider aria-label="Tolerance" min={1} max={60} step={1} value={[tolerance]} onValueChange={([v]) => setTolerance(v)} />
              <span className="w-10 rounded-md bg-muted px-2 py-0.5 text-center font-mono text-xs tabular-nums">{tolerance}</span>
            </div>
          </Section>
          <Section title="Edge softness" hint="Smooths the outline so it doesn't look cut with scissors.">
            <div className="flex items-center gap-3">
              <Slider aria-label="Edge softness" min={0} max={100} step={1} value={[softness]} onValueChange={([v]) => setSoftness(v)} />
              <span className="w-10 rounded-md bg-muted px-2 py-0.5 text-center font-mono text-xs tabular-nums">{softness}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex flex-col gap-0.5">
                <Label htmlFor="everywhere">Remove this colour everywhere</Label>
                <span className="text-xs text-muted-foreground">Also clears holes, like the inside of the letter O</span>
              </span>
              <Switch id="everywhere" checked={global} onCheckedChange={setGlobal} />
            </div>
          </Section>
          <Section title="New background">
            <Segmented
              label="New background"
              value={fill}
              options={[
                { value: "none", label: "Transparent" },
                { value: "white", label: "White" },
                { value: "colour", label: "Colour" },
              ]}
              onChange={setFill}
            />
            {fill === "colour" && (
              <div className="flex items-center gap-3">
                <ColourField label="Background colour" value={colour} onChange={setColour} />
              </div>
            )}
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button size="lg" disabled={!cut} onClick={async () => downloadBlob(await make(), name)}>
              <Download /> Download PNG
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setTolerance(14);
                setSoftness(25);
                setGlobal(false);
                setSeeds([]);
              }}
            >
              <RotateCcw /> Reset settings
            </Button>
          </div>
        </aside>
      </div>
      {cut && <ContinueWith slugs={["compress-image", "icon-refactor", "social-media-sizes"]} make={make} />}
    </div>
  );
}
