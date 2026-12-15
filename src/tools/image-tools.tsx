"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ColourField } from "@/components/ui/colour-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { fileToCanvas } from "@/lib/image/decode";
import { applyFilter, NO_FILTER, type PhotoFilter, PRESETS as FILTER_PRESETS } from "@/lib/image/filters";
import { autoLevels, levels, sharpen } from "@/lib/image/enhance";
import { drawBorder, drawWatermark } from "@/lib/image/pipeline";
import type { Border, ImageJob, MarkPosition, OutMime, Watermark } from "@/lib/image/types";
import { cn } from "@/lib/utils";

/** Settings panel + recipe for each tool that uses the shared ToolShell. */
export interface ImageToolConfig<O> {
  defaults: O;
  /** Settings panel. `files` are the images added so far (for live previews). */
  Options: (p: { value: O; onChange: (v: O) => void; files: File[] }) => ReactNode;
  job: (o: O) => ImageJob;
  /** Added to output file names, e.g. "-compressed". */
  suffix?: string;
  /** Keep the original when re-encoding didn't make it smaller (compress). */
  keepIfLarger?: boolean;
  /** Button verb, e.g. "Compress" → "Compress 3 images". */
  action: string;
  /** Show the hidden metadata found in each file before processing. */
  scanMetadata?: boolean;
}

export function Section({ title, hint, children, aside }: { title: string; hint?: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-border px-5 py-4 first:border-t-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-semibold">{title}</h3>
          {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Value({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{children}</span>;
}

function QualitySlider({ value, onChange, label = "Quality" }: { value: number; onChange: (v: number) => void; label?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <Value>{Math.round(value * 100)}%</Value>
      </div>
      <Slider aria-label={label} min={10} max={100} step={1} value={[Math.round(value * 100)]} onValueChange={([v]) => onChange(v / 100)} />
    </div>
  );
}

function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex flex-col gap-0.5">
        <Label htmlFor={id}>{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  unit,
  disabled,
  min = 1,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  disabled?: boolean;
  min?: number;
}) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          disabled={disabled}
          value={value ?? ""}
          placeholder="Auto"
          onChange={(e) => onChange(e.target.value === "" ? null : Math.max(min, Number(e.target.value)))}
        />
        {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
      </div>
    </div>
  );
}

function RadioCards<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: { value: T; label: string; hint: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" className="flex flex-col gap-2">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition",
            value === o.value ? "border-primary bg-accent" : "border-border hover:border-muted-foreground",
          )}
        >
          <input
            type="radio"
            name={name}
            className="mt-0.5 size-4 accent-[var(--primary)]"
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">{o.label}</span>
            <span className="text-xs text-muted-foreground">{o.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

const FORMAT_OPTIONS: { value: OutMime | "same"; label: string }[] = [
  { value: "same", label: "Same" },
  { value: "image/jpeg", label: "JPG" },
  { value: "image/webp", label: "WebP" },
  { value: "image/png", label: "PNG" },
];

// ---------- Compress ----------
type Level = "recommended" | "strong" | "light" | "custom";
interface CompressOpts {
  level: Level;
  quality: number;
  target: boolean;
  targetKB: number;
  format: OutMime | "same";
}
const LEVELS: Record<Exclude<Level, "custom">, { quality: number; colors: number }> = {
  recommended: { quality: 0.8, colors: 256 },
  strong: { quality: 0.6, colors: 96 },
  light: { quality: 0.92, colors: 0 },
};

const compress: ImageToolConfig<CompressOpts> = {
  defaults: { level: "recommended", quality: 0.8, target: false, targetKB: 200, format: "same" },
  action: "Compress",
  suffix: "-compressed",
  keepIfLarger: true,
  job: (o) => {
    const colors = o.level === "custom" ? (o.quality >= 0.9 ? 0 : Math.round(32 + o.quality * 224)) : LEVELS[o.level].colors;
    return { format: o.format, quality: o.quality, targetKB: o.target ? o.targetKB : null, pngColors: colors };
  },
  Options: ({ value: o, onChange }) => (
    <>
      <Section title="Compression level">
        <RadioCards<Level>
          name="level"
          value={o.level}
          onChange={(level) => onChange({ ...o, level, quality: level === "custom" ? o.quality : LEVELS[level].quality })}
          options={[
            { value: "recommended", label: "Recommended", hint: "Good balance. Usually 50–70% smaller." },
            { value: "strong", label: "Strong", hint: "Smallest files, with slight quality loss." },
            { value: "light", label: "Light", hint: "Best quality. PNGs stay lossless." },
          ]}
        />
        <QualitySlider value={o.quality} onChange={(quality) => onChange({ ...o, quality, level: "custom" })} />
      </Section>
      <Section title="Target file size" hint="Lower the quality until each file fits.">
        <SwitchRow id="target" label="Use a target size" checked={o.target} onChange={(target) => onChange({ ...o, target })} />
        <NumberField id="targetKB" label="Max size per image" unit="KB" disabled={!o.target} value={o.targetKB} onChange={(v) => onChange({ ...o, targetKB: v ?? 200 })} />
      </Section>
      <Section title="Output format" hint="Same keeps each file's format. WebP is usually the smallest.">
        <Segmented label="Output format" value={o.format} options={FORMAT_OPTIONS} onChange={(format) => onChange({ ...o, format })} />
      </Section>
    </>
  ),
};

// ---------- Resize ----------
interface ResizeOpts {
  mode: "pixels" | "percent";
  width: number | null;
  height: number | null;
  percent: number;
  keepRatio: boolean;
  allowUpscale: boolean;
}
const resize: ImageToolConfig<ResizeOpts> = {
  defaults: { mode: "pixels", width: 1200, height: null, percent: 50, keepRatio: true, allowUpscale: false },
  action: "Resize",
  suffix: "-resized",
  job: (o) => ({
    format: "same",
    quality: 0.92,
    resize:
      o.mode === "percent"
        ? { percent: o.percent, keepRatio: true, allowUpscale: true }
        : { width: o.width, height: o.height, keepRatio: o.keepRatio, allowUpscale: o.allowUpscale },
  }),
  Options: ({ value: o, onChange }) => (
    <>
      <Section title="Resize by">
        <Segmented
          label="Resize by"
          value={o.mode}
          options={[
            { value: "pixels", label: "Pixels" },
            { value: "percent", label: "Percentage" },
          ]}
          onChange={(mode) => onChange({ ...o, mode })}
        />
        {o.mode === "pixels" ? (
          <>
            <div className="flex gap-3">
              <NumberField id="w" label="Width" unit="px" value={o.width} onChange={(width) => onChange({ ...o, width })} />
              <NumberField id="h" label="Height" unit="px" value={o.height} onChange={(height) => onChange({ ...o, height })} />
            </div>
            <p className="text-xs text-muted-foreground">Leave one empty to scale by the other.</p>
            <SwitchRow
              id="ratio"
              label="Keep aspect ratio"
              hint="Fit inside the size without stretching"
              checked={o.keepRatio}
              onChange={(keepRatio) => onChange({ ...o, keepRatio })}
            />
            <SwitchRow id="up" label="Allow enlarging" hint="Small images can look soft" checked={o.allowUpscale} onChange={(allowUpscale) => onChange({ ...o, allowUpscale })} />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Scale</span>
              <Value>{o.percent}%</Value>
            </div>
            <Slider aria-label="Scale" min={5} max={200} step={1} value={[o.percent]} onValueChange={([percent]) => onChange({ ...o, percent })} />
            <div className="flex gap-2">
              {[25, 50, 75, 150].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChange({ ...o, percent: p })}
                  className={cn(
                    "h-8 flex-1 rounded-md border text-xs font-medium",
                    o.percent === p ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-muted",
                  )}
                >
                  {p}%
                </button>
              ))}
            </div>
          </>
        )}
      </Section>
    </>
  ),
};

// ---------- Crop ----------
interface CropOpts {
  ratio: string;
  anchor: [number, number];
  shape: "rectangle" | "circle" | "rounded";
}
const RATIOS = ["1:1", "4:5", "3:4", "2:3", "9:16", "16:9", "4:3", "3:2"];
const crop: ImageToolConfig<CropOpts> = {
  defaults: { ratio: "1:1", anchor: [0.5, 0.5], shape: "rectangle" },
  action: "Crop",
  suffix: "-cropped",
  job: (o) => {
    const [a, b] = o.ratio.split(":").map(Number);
    return { format: "same", quality: 0.92, crop: { ratio: a / b, anchorX: o.anchor[0], anchorY: o.anchor[1] }, shape: o.shape === "rectangle" ? null : o.shape };
  },
  Options: ({ value: o, onChange }) => (
    <>
      <Section
        title="Shape"
        hint={o.shape === "rectangle" ? undefined : `The corners become transparent, so JPG photos are saved as PNG.${o.shape === "circle" && o.ratio !== "1:1" ? " Pick 1:1 for a perfect circle." : ""}`}
      >
        <Segmented
          label="Shape"
          value={o.shape}
          options={[
            { value: "rectangle", label: "Rectangle" },
            { value: "circle", label: "Circle" },
            { value: "rounded", label: "Rounded" },
          ]}
          onChange={(shape) => onChange({ ...o, shape, ratio: shape === "circle" ? "1:1" : o.ratio })}
        />
      </Section>
      <Section title="Aspect ratio">
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Aspect ratio">
          {RATIOS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={o.ratio === r}
              onClick={() => onChange({ ...o, ratio: r })}
              className={cn(
                "h-9 rounded-md border text-sm font-medium tabular-nums",
                o.ratio === r ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-muted",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Keep this part" hint="Which part of the image stays when the sides are cut.">
        <div className="grid w-36 grid-cols-3 gap-1.5" role="group" aria-label="Part to keep">
          {[0, 0.5, 1].flatMap((y) =>
            [0, 0.5, 1].map((x) => {
              const on = o.anchor[0] === x && o.anchor[1] === y;
              const name = `${y === 0 ? "top" : y === 1 ? "bottom" : "middle"} ${x === 0 ? "left" : x === 1 ? "right" : "centre"}`;
              return (
                <button
                  key={`${x}-${y}`}
                  type="button"
                  aria-label={name}
                  aria-pressed={on}
                  onClick={() => onChange({ ...o, anchor: [x, y] })}
                  className={cn("size-11 rounded-md border", on ? "border-primary bg-primary shadow-[0_0_14px_var(--glow)]" : "border-border bg-muted hover:bg-border")}
                />
              );
            }),
          )}
        </div>
      </Section>
    </>
  ),
};

// ---------- Convert ----------
interface JpgOpts {
  quality: number;
  background: string;
}
const toJpg: ImageToolConfig<JpgOpts> = {
  defaults: { quality: 0.9, background: "#FFFFFF" },
  action: "Convert",
  job: (o) => ({ format: "image/jpeg", quality: o.quality, background: o.background }),
  Options: ({ value: o, onChange }) => (
    <>
      <Section title="JPG quality">
        <QualitySlider value={o.quality} onChange={(quality) => onChange({ ...o, quality })} />
      </Section>
      <Section title="Background" hint="JPG can't be transparent, so transparent areas get this colour.">
        <div className="flex items-center gap-3">
          <ColourField label="Background colour" value={o.background} onChange={(hex) => onChange({ ...o, background: hex.toUpperCase() })} />
        </div>
      </Section>
    </>
  ),
};

const toPng: ImageToolConfig<Record<string, never>> = {
  defaults: {},
  action: "Convert",
  job: () => ({ format: "image/png", quality: 1 }),
  Options: () => (
    <Section title="Nothing to set" hint="PNG is lossless and keeps transparency. Use Compress image afterwards to make it smaller." />
  ),
};

const toWebp: ImageToolConfig<{ quality: number }> = {
  defaults: { quality: 0.85 },
  action: "Convert",
  job: (o) => ({ format: "image/webp", quality: o.quality }),
  Options: ({ value: o, onChange }) => (
    <Section title="WebP quality" hint="85% looks the same as the original for most photos.">
      <QualitySlider value={o.quality} onChange={(quality) => onChange({ quality })} />
    </Section>
  ),
};

interface SvgOpts {
  mode: "scale" | "width";
  scale: number;
  width: number | null;
}
const svgToPng: ImageToolConfig<SvgOpts> = {
  defaults: { mode: "scale", scale: 2, width: 1024 },
  action: "Convert",
  job: (o) => ({
    format: "image/png",
    quality: 1,
    resize: o.mode === "scale" ? { percent: o.scale * 100, keepRatio: true, allowUpscale: true } : { width: o.width, keepRatio: true, allowUpscale: true },
  }),
  Options: ({ value: o, onChange }) => (
    <Section title="Output size">
      <Segmented
        label="Size mode"
        value={o.mode}
        options={[
          { value: "scale", label: "Scale" },
          { value: "width", label: "Exact width" },
        ]}
        onChange={(mode) => onChange({ ...o, mode })}
      />
      {o.mode === "scale" ? (
        <Segmented
          label="Scale"
          value={String(o.scale)}
          options={["1", "2", "3", "4"].map((s) => ({ value: s, label: `${s}x` }))}
          onChange={(s) => onChange({ ...o, scale: Number(s) })}
        />
      ) : (
        <NumberField id="svgw" label="Width" unit="px" value={o.width} onChange={(width) => onChange({ ...o, width })} />
      )}
    </Section>
  ),
};

// ---------- Rotate ----------
interface RotateOpts {
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
}
const rotate: ImageToolConfig<RotateOpts> = {
  defaults: { rotate: 90, flipH: false, flipV: false },
  action: "Rotate",
  suffix: "-rotated",
  job: (o) => ({ format: "same", quality: 0.95, rotate: o.rotate, flipH: o.flipH, flipV: o.flipV }),
  Options: ({ value: o, onChange }) => (
    <>
      <Section title="Rotate">
        <Segmented
          label="Rotation"
          value={String(o.rotate)}
          options={[
            { value: "0", label: "None" },
            { value: "90", label: "90° right" },
            { value: "180", label: "180°" },
            { value: "270", label: "90° left" },
          ]}
          onChange={(v) => onChange({ ...o, rotate: Number(v) as RotateOpts["rotate"] })}
        />
      </Section>
      <Section title="Flip">
        <SwitchRow id="fh" label="Flip horizontally" hint="Mirror left and right" checked={o.flipH} onChange={(flipH) => onChange({ ...o, flipH })} />
        <SwitchRow id="fv" label="Flip vertically" hint="Mirror top and bottom" checked={o.flipV} onChange={(flipV) => onChange({ ...o, flipV })} />
      </Section>
    </>
  ),
};

// ---------- Remove metadata ----------
const removeMetadata: ImageToolConfig<Record<string, never>> = {
  defaults: {},
  action: "Remove metadata from",
  suffix: "-clean",
  scanMetadata: true,
  job: () => ({ format: "same", quality: 0.95 }),
  Options: () => (
    <Section
      title="What gets removed"
      hint="GPS location, camera and lens, date and time, software, comments and all other EXIF, XMP and IPTC data. Rotation is applied to the pixels first, so photos stay upright."
    />
  ),
};

// ---------- HEIC to JPG ----------
const heicToJpg: ImageToolConfig<{ quality: number }> = {
  defaults: { quality: 0.9 },
  action: "Convert",
  job: (o) => ({ format: "image/jpeg", quality: o.quality }),
  Options: ({ value: o, onChange }) => (
    <>
      <Section title="JPG quality" hint="90% looks the same as the original photo and is about half the size of the HEIC file.">
        <QualitySlider value={o.quality} onChange={(quality) => onChange({ quality })} />
      </Section>
      <Section
        title="What you get"
        hint="A JPG that opens on every phone, computer and website. The photo is turned the right way up, and its location and camera data are left out."
      />
    </>
  ),
};

// ---------- Add watermark ----------
interface WatermarkOpts {
  kind: "text" | "logo";
  text: string;
  color: string;
  opacity: number;
  size: number;
  position: Exclude<MarkPosition, "tile">;
  tile: boolean;
  angle: number;
  logo: File | null;
}

const toWatermark = (o: WatermarkOpts): Watermark => ({
  kind: o.kind,
  text: o.text,
  color: o.color,
  opacity: o.opacity,
  size: o.size,
  position: o.tile ? "tile" : o.position,
  angle: o.angle,
  logo: o.kind === "logo" ? o.logo : null,
});

/** The first image with the current watermark, drawn with the same code as the export. */
function WatermarkPreview({ file, wm }: { file?: File; wm: Watermark }) {
  const base = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    let alive = true;
    base.current = null;
    if (file)
      fileToCanvas(file, 640)
        .then((c) => {
          if (!alive) return;
          base.current = c;
          setReady((n) => n + 1);
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(() => {
    const src = base.current;
    const out = view.current;
    if (!src || !out) return;
    out.width = src.width;
    out.height = src.height;
    out.getContext("2d")!.drawImage(src, 0, 0);
    drawWatermark(out, wm).catch(() => {});
  }, [wm, ready]);

  if (!file) return null;
  return (
    <div className="grid place-items-center overflow-hidden rounded-lg border border-border bg-checker">
      <canvas ref={view} aria-label="Preview of the watermark on your first image" className="max-h-64 max-w-full" />
    </div>
  );
}

const POSITIONS: Exclude<MarkPosition, "tile">[] = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"];
const POSITION_NAMES: Record<string, string> = { t: "top", m: "middle", b: "bottom", l: "left", c: "centre", r: "right" };

function WatermarkOptions({ value: o, onChange, files }: { value: WatermarkOpts; onChange: (v: WatermarkOpts) => void; files: File[] }) {
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoUrl, setLogoUrl] = useState("");
  useEffect(() => {
    if (!o.logo) return setLogoUrl("");
    const u = URL.createObjectURL(o.logo);
    setLogoUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [o.logo]);
  const wm = toWatermark(o);

  return (
    <>
      <Section title="Preview" hint={files.length > 1 ? `Showing your first image. The same mark goes on all ${files.length}.` : undefined}>
        <WatermarkPreview file={files[0]} wm={wm} />
      </Section>
      <Section title="Watermark">
        <Segmented
          label="Watermark type"
          value={o.kind}
          options={[
            { value: "text", label: "Text" },
            { value: "logo", label: "Logo" },
          ]}
          onChange={(kind) => onChange({ ...o, kind })}
        />
        {o.kind === "text" ? (
          <div className="flex items-end gap-3">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="wm-text" className="text-xs text-muted-foreground">
                Text
              </Label>
              <Input id="wm-text" value={o.text} maxLength={80} onChange={(e) => onChange({ ...o, text: e.target.value })} />
            </div>
            <ColourField label="Text colour" value={o.color} onChange={(color) => onChange({ ...o, color })} className="h-10" />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <input
              ref={logoInput}
              type="file"
              accept="image/png,image/webp,image/jpeg,image/svg+xml"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onChange({ ...o, logo: f });
                e.target.value = "";
              }}
            />
            <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-checker [--checker-size:10px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logoUrl ? <img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" /> : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{o.logo ? o.logo.name : "No logo yet"}</span>
              <span className="text-xs text-muted-foreground">A PNG with a transparent background works best.</span>
            </span>
            <button type="button" onClick={() => logoInput.current?.click()} className="h-9 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted">
              {o.logo ? "Change" : "Choose logo"}
            </button>
          </div>
        )}
      </Section>
      <Section title="Size and opacity">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Size</span>
            <Value>{Math.round(o.size * 100)}% of width</Value>
          </div>
          <Slider aria-label="Size" min={5} max={80} step={1} value={[Math.round(o.size * 100)]} onValueChange={([v]) => onChange({ ...o, size: v / 100 })} />
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Opacity</span>
            <Value>{Math.round(o.opacity * 100)}%</Value>
          </div>
          <Slider aria-label="Opacity" min={10} max={100} step={1} value={[Math.round(o.opacity * 100)]} onValueChange={([v]) => onChange({ ...o, opacity: v / 100 })} />
        </div>
      </Section>
      <Section title="Position">
        <SwitchRow
          id="wm-tile"
          label="Repeat across the image"
          hint="A diagonal pattern that is hard to crop out"
          checked={o.tile}
          onChange={(tile) => onChange({ ...o, tile, size: tile && o.size > 0.3 ? 0.2 : o.size })}
        />
        {o.tile ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Angle</span>
              <Value>{o.angle}°</Value>
            </div>
            <Slider aria-label="Angle" min={-60} max={60} step={5} value={[o.angle]} onValueChange={([angle]) => onChange({ ...o, angle })} />
          </div>
        ) : (
          <div className="grid w-36 grid-cols-3 gap-1.5" role="group" aria-label="Watermark position">
            {POSITIONS.map((p) => {
              const on = o.position === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-label={`${POSITION_NAMES[p[0]]} ${POSITION_NAMES[p[1]]}`}
                  aria-pressed={on}
                  onClick={() => onChange({ ...o, position: p })}
                  className={cn("size-11 rounded-md border", on ? "border-primary bg-primary shadow-[0_0_14px_var(--glow)]" : "border-border bg-muted hover:bg-border")}
                />
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}

const watermark: ImageToolConfig<WatermarkOpts> = {
  defaults: { kind: "text", text: "© Your name", color: "#ffffff", opacity: 0.6, size: 0.3, position: "br", tile: false, angle: -30, logo: null },
  action: "Watermark",
  suffix: "-watermarked",
  job: (o) => ({ format: "same", quality: 0.92, watermark: toWatermark(o) }),
  Options: WatermarkOptions,
};

// ---------- Photo filters ----------
const ADJUST: { key: "brightness" | "contrast" | "saturation" | "warmth" | "vignette"; label: string; min: number }[] = [
  { key: "brightness", label: "Brightness", min: -100 },
  { key: "contrast", label: "Contrast", min: -100 },
  { key: "saturation", label: "Saturation", min: -100 },
  { key: "warmth", label: "Warmth", min: -100 },
  { key: "vignette", label: "Dark corners", min: 0 },
];

/** The first image, small, drawn with the same pixel code as the export. */
function useSmallCanvas(file: File | undefined, side: number) {
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let alive = true;
    setBase(null);
    if (file)
      fileToCanvas(file, side)
        .then((c) => alive && setBase(c))
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [file, side]);
  return base;
}

function FilteredCanvas({ base, filter, label, className }: { base: HTMLCanvasElement; filter: PhotoFilter; label: string; className?: string }) {
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const out = view.current;
    if (!out) return;
    out.width = base.width;
    out.height = base.height;
    const x = out.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(base, 0, 0);
    const d = x.getImageData(0, 0, out.width, out.height);
    applyFilter(d.data, out.width, out.height, filter);
    x.putImageData(d, 0, 0);
  }, [base, filter]);
  return <canvas ref={view} aria-label={label || undefined} aria-hidden={label ? undefined : true} className={className} />;
}

function FilterOptions({ value: o, onChange, files }: { value: PhotoFilter; onChange: (v: PhotoFilter) => void; files: File[] }) {
  const big = useSmallCanvas(files[0], 640);
  const thumb = useSmallCanvas(files[0], 120);
  return (
    <>
      {big && (
        <div className="grid place-items-center overflow-hidden rounded-lg border border-border bg-checker">
          <FilteredCanvas base={big} filter={o} label="Preview of the filter on your first image" className="max-h-64 max-w-full" />
        </div>
      )}
      <Section title="Look">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Look">
          {FILTER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={o.preset === p.id}
              onClick={() => onChange({ ...o, preset: p.id })}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg border p-1.5 text-xs font-medium transition",
                o.preset === p.id ? "border-primary bg-accent" : "border-transparent hover:bg-muted",
              )}
            >
              {thumb ? (
                <FilteredCanvas base={thumb} filter={{ ...NO_FILTER, preset: p.id }} label="" className="aspect-square w-full rounded-md object-cover" />
              ) : (
                <span className="aspect-square w-full rounded-md bg-muted" />
              )}
              {p.label}
            </button>
          ))}
        </div>
      </Section>
      <Section
        title="Adjust"
        aside={
          <button type="button" className="text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => onChange({ ...NO_FILTER, preset: o.preset })}>
            Reset
          </button>
        }
      >
        {ADJUST.map((a) => (
          <div key={a.key} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{a.label}</span>
              <Value>{o[a.key] > 0 && a.min < 0 ? `+${o[a.key]}` : o[a.key]}</Value>
            </div>
            <Slider aria-label={a.label} min={a.min} max={100} step={1} value={[o[a.key]]} onValueChange={([v]) => onChange({ ...o, [a.key]: v })} />
          </div>
        ))}
      </Section>
    </>
  );
}

const photoFilters: ImageToolConfig<PhotoFilter> = {
  defaults: { ...NO_FILTER, preset: "vivid" },
  action: "Apply filter to",
  suffix: "-filtered",
  job: (o) => ({ format: "same", quality: 0.92, filter: o }),
  Options: FilterOptions,
};

// ---------- Adjust quality ----------
interface AdjustOpts {
  auto: boolean;
  sharpen: number;
  brightness: number;
  contrast: number;
  format: OutMime | "same";
  quality: number;
}

/** What Adjust quality does to pixels, shared by the preview and the download. */
const adjustFilter = (o: AdjustOpts): PhotoFilter => ({ ...NO_FILTER, brightness: o.brightness, contrast: o.contrast });

/**
 * The middle of the first photo at full size, before and after. Sharpening only shows at 100%. Auto fix measures the
 * light of the whole photo (from a small copy), so this part is stretched the same way as the download.
 */
function AdjustPreview({ file, o }: { file?: File; o: AdjustOpts }) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  const [src, setSrc] = useState<{ crop: ImageData; lv: { low: number; high: number } } | null>(null);
  useEffect(() => {
    let alive = true;
    setSrc(null);
    if (file)
      Promise.all([fileToCanvas(file, 6000), fileToCanvas(file, 480)])
        .then(([full, small]) => {
          if (!alive) return;
          const side = Math.min(280, full.width, full.height);
          const crop = full.getContext("2d")!.getImageData(Math.round((full.width - side) / 2), Math.round((full.height - side) / 2), side, side);
          setSrc({ crop, lv: levels(small.getContext("2d")!.getImageData(0, 0, small.width, small.height).data) });
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [file]);
  useEffect(() => {
    if (!src) return;
    const draw = (c: HTMLCanvasElement | null, fix: boolean) => {
      if (!c) return;
      c.width = src.crop.width;
      c.height = src.crop.height;
      const d = new ImageData(new Uint8ClampedArray(src.crop.data), src.crop.width, src.crop.height);
      if (fix) {
        if (o.auto) autoLevels(d.data, src.lv);
        applyFilter(d.data, d.width, d.height, adjustFilter(o));
        if (o.sharpen) sharpen(d.data, d.width, d.height, o.sharpen);
      }
      c.getContext("2d")!.putImageData(d, 0, 0);
    };
    draw(before.current, false);
    draw(after.current, true);
  }, [src, o]);
  if (!file) return null;
  return (
    <figure className="flex flex-col gap-2 px-3 pt-3">
      <div className="grid grid-cols-2 gap-2">
        {(["Before", "After"] as const).map((label, i) => (
          <div key={label} className="relative overflow-hidden rounded-lg border border-border bg-checker">
            <canvas ref={i ? after : before} aria-label={`${label}: the middle of your first image at full size`} className="block aspect-square w-full object-cover" />
            <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white">{label}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-xs text-muted-foreground">The middle of your first image, at full size.</figcaption>
    </figure>
  );
}

function AdjustOptions({ value: o, onChange, files }: { value: AdjustOpts; onChange: (v: AdjustOpts) => void; files: File[] }) {
  const lossy = o.format !== "image/png";
  return (
    <>
      <AdjustPreview file={files[0]} o={o} />
      <Section title="Fix">
        <SwitchRow id="auto-fix" label="Auto fix light" hint="Stretches dull, flat light so blacks are black and whites are white" checked={o.auto} onChange={(auto) => onChange({ ...o, auto })} />
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Sharpen</span>
            <Value>{o.sharpen}</Value>
          </div>
          <Slider aria-label="Sharpen" min={0} max={100} step={1} value={[o.sharpen]} onValueChange={([sharpen]) => onChange({ ...o, sharpen })} />
        </div>
        {(["brightness", "contrast"] as const).map((k) => (
          <div key={k} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{k === "brightness" ? "Brightness" : "Contrast"}</span>
              <Value>{o[k] > 0 ? `+${o[k]}` : o[k]}</Value>
            </div>
            <Slider aria-label={k === "brightness" ? "Brightness" : "Contrast"} min={-100} max={100} step={1} value={[o[k]]} onValueChange={([v]) => onChange({ ...o, [k]: v })} />
          </div>
        ))}
      </Section>
      <Section title="Save as" hint={lossy ? "Higher quality keeps more detail and makes a bigger file. 92% looks the same as the original." : "PNG is lossless, so there is no quality to set."}>
        <Segmented label="Save as" value={o.format} options={FORMAT_OPTIONS} onChange={(format) => onChange({ ...o, format })} />
        {lossy && <QualitySlider value={o.quality} onChange={(quality) => onChange({ ...o, quality })} />}
      </Section>
    </>
  );
}

const adjustQuality: ImageToolConfig<AdjustOpts> = {
  defaults: { auto: true, sharpen: 30, brightness: 0, contrast: 0, format: "same", quality: 0.92 },
  action: "Fix",
  suffix: "-fixed",
  job: (o) => ({ format: o.format, quality: o.quality, filter: adjustFilter(o), enhance: { auto: o.auto, sharpen: o.sharpen } }),
  Options: AdjustOptions,
};

// ---------- Add border ----------
const BORDER_COLOURS = ["#FFFFFF", "#000000", "#F4EFE6", "#F25A18"];

function BorderPreview({ file, b }: { file?: File; b: Border }) {
  const view = useRef<HTMLCanvasElement>(null);
  const base = useSmallCanvas(file, 480);
  useEffect(() => {
    const c = view.current;
    if (!c || !base) return;
    const framed = drawBorder((w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), base, b);
    c.width = framed.width;
    c.height = framed.height;
    const x = c.getContext("2d")!;
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(framed, 0, 0);
  }, [base, b]);
  if (!file) return null;
  return (
    <div className="grid place-items-center overflow-hidden rounded-lg border border-border bg-checker p-3">
      <canvas ref={view} aria-label="Preview of the border on your first image" className="max-h-64 max-w-full" />
    </div>
  );
}

function BorderOptions({ value: b, onChange, files }: { value: Border; onChange: (v: Border) => void; files: File[] }) {
  return (
    <>
      <BorderPreview file={files[0]} b={b} />
      <Section title="Shape">
        <Segmented
          label="Shape"
          value={b.square ? "square" : "even"}
          options={[
            { value: "even", label: "Even frame" },
            { value: "square", label: "Make it square" },
          ]}
          onChange={(v) => onChange({ ...b, square: v === "square" })}
        />
        {b.square && <p className="text-xs text-muted-foreground">Fills out the short sides, so the whole photo fits a square post without cropping.</p>}
      </Section>
      <Section title="Border" hint="Measured from the shorter side of each image, so a batch of different sizes matches.">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Width</span>
            <Value>{Math.round(b.width * 100)}%</Value>
          </div>
          <Slider aria-label="Border width" min={0} max={25} step={1} value={[Math.round(b.width * 100)]} onValueChange={([v]) => onChange({ ...b, width: v / 100 })} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {BORDER_COLOURS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Border colour ${c}`}
              aria-pressed={b.color.toUpperCase() === c}
              onClick={() => onChange({ ...b, color: c })}
              className={cn("size-8 rounded-full border border-border transition", b.color.toUpperCase() === c && "ring-2 ring-primary ring-offset-2 ring-offset-card")}
              style={{ background: c }}
            />
          ))}
          <ColourField label="Border colour" value={b.color} onChange={(hex) => onChange({ ...b, color: hex.toUpperCase() })} />
        </div>
      </Section>
      <Section title="Rounded corners" hint={b.radius > 0 ? "The corners outside become see-through, so a JPG is saved as PNG." : undefined}>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Roundness</span>
            <Value>{Math.round(b.radius * 100)}%</Value>
          </div>
          <Slider aria-label="Roundness" min={0} max={50} step={1} value={[Math.round(b.radius * 100)]} onValueChange={([v]) => onChange({ ...b, radius: v / 100 })} />
        </div>
      </Section>
    </>
  );
}

const addBorder: ImageToolConfig<Border> = {
  defaults: { width: 0.05, color: "#FFFFFF", radius: 0, square: false },
  action: "Add border to",
  suffix: "-border",
  job: (b) => ({ format: "same", quality: 0.92, border: b }),
  Options: BorderOptions,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const IMAGE_TOOLS: Record<string, ImageToolConfig<any>> = {
  "adjust-quality": adjustQuality,
  "add-border": addBorder,
  "photo-filters": photoFilters,
  "compress-image": compress,
  "resize-image": resize,
  "crop-image": crop,
  "convert-to-jpg": toJpg,
  "convert-to-png": toPng,
  "convert-to-webp": toWebp,
  "svg-to-png": svgToPng,
  "rotate-image": rotate,
  "remove-metadata": removeMetadata,
  "heic-to-jpg": heicToJpg,
  "add-watermark": watermark,
};
