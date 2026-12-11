"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { gridTiles, postOrder, TILE_SHAPES, type TileShape } from "@/lib/image/grid";
import { downloadBlob, zipFiles } from "@/lib/image/process";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { FileBar, ImageIntake, baseName, outputFormat, useSingleImage } from "./SingleImage";

// "3 across" is a carousel (slides up to 4:5); the grids match a profile, which shows posts as 3:4.
const PRESETS: { label: string; cols: number; rows: number; shape: TileShape }[] = [
  { label: "3 across", cols: 3, rows: 1, shape: "4:5" },
  { label: "3 × 3", cols: 3, rows: 3, shape: "3:4" },
  { label: "2 × 2", cols: 2, rows: 2, shape: "any" },
  { label: "3 × 2", cols: 3, rows: 2, shape: "3:4" },
];

const SHAPE_HINT: Record<TileShape, string> = {
  any: "Keeps the whole photo. Tiles take whatever shape the grid gives.",
  square: "Every tile is square. The edges outside are cut off.",
  "4:5": "The tallest shape a carousel slide shows without cropping.",
  "3:4": "The shape a profile grid shows, so the tiles line up there.",
};

export function SplitterTool() {
  const accept = getTool("image-splitter")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [preview, setPreview] = useState("");
  const [loadError, setLoadError] = useState("");
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(3);
  const [shape, setShape] = useState<TileShape>("3:4");
  const [order, setOrder] = useState<"reading" | "posting">("reading");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBase(null);
    setLoadError("");
    if (!file) return;
    let alive = true;
    fileToCanvas(file, 8000)
      .then((c) => alive && setBase(c))
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(() => {
    if (!file) return setPreview("");
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const grid = useMemo(() => (base ? gridTiles(base.width, base.height, cols, rows, TILE_SHAPES[shape]) : null), [base, cols, rows, shape]);
  const numbers = order === "posting" ? postOrder(cols * rows) : Array.from({ length: cols * rows }, (_, i) => i + 1);

  const save = async () => {
    if (!base || !grid || !file) return;
    setSaving(true);
    try {
      const fmt = outputFormat(file);
      const pad = String(grid.tiles.length).length;
      const items = await Promise.all(
        grid.tiles.map(async (t, i) => {
          const c = document.createElement("canvas");
          c.width = t.w;
          c.height = t.h;
          c.getContext("2d")!.drawImage(base, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h);
          return { name: `${baseName(file)}-${String(numbers[i]).padStart(pad, "0")}.${fmt.ext}`, blob: await canvasToBlob(c, fmt.mime, 0.92) };
        }),
      );
      items.sort((a, b) => a.name.localeCompare(b.name));
      downloadBlob(await zipFiles(items), `${baseName(file)}-${cols}x${rows}.zip`);
    } finally {
      setSaving(false);
    }
  };

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a photo to split" />;

  const tile = grid?.tiles[0];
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
          <div className="grid min-h-64 place-items-center overflow-hidden rounded-2xl border border-border bg-checker p-3">
            {base && grid ? (
              <div className="relative inline-block max-w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="" className="block max-h-[65vh] w-auto max-w-full" />
                {/* Dim what the square crop cuts away. */}
                <div
                  aria-hidden="true"
                  className="absolute outline outline-[9999px] outline-black/55"
                  style={{
                    left: `${(grid.area.x / base.width) * 100}%`,
                    top: `${(grid.area.y / base.height) * 100}%`,
                    width: `${(grid.area.w / base.width) * 100}%`,
                    height: `${(grid.area.h / base.height) * 100}%`,
                  }}
                />
                <ol aria-label="Tiles" className="absolute inset-0 overflow-hidden">
                  {grid.tiles.map((t, i) => (
                    <li
                      key={`${t.row}-${t.col}`}
                      className="absolute grid place-items-center border border-white/90 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.35)]"
                      style={{ left: `${(t.x / base.width) * 100}%`, top: `${(t.y / base.height) * 100}%`, width: `${(t.w / base.width) * 100}%`, height: `${(t.h / base.height) * 100}%` }}
                    >
                      <span className="grid size-7 place-items-center rounded-full bg-black/65 text-xs font-semibold text-white">{numbers[i]}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              !loadError && <LoaderCircle aria-label="Opening image" className="size-6 animate-spin text-muted-foreground" />
            )}
          </div>
          {tile && (
            <p className="text-center text-sm text-muted-foreground" role="status">
              {grid!.tiles.length} tiles of {tile.w} × {tile.h} pixels{grid!.area.w !== base!.width || grid!.area.h !== base!.height ? ". The dimmed edges are cut off." : "."}
            </p>
          )}
        </section>

        <aside aria-label="Settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Section title="Grid">
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Common grids">
              {PRESETS.map((p) => {
                const on = p.cols === cols && p.rows === rows && p.shape === shape;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setCols(p.cols);
                      setRows(p.rows);
                      setShape(p.shape);
                    }}
                    className={cn("h-9 rounded-md border text-sm font-medium tabular-nums", on ? "border-primary bg-accent" : "border-border hover:bg-muted")}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            {(
              [
                ["Columns", cols, setCols],
                ["Rows", rows, setRows],
              ] as const
            ).map(([label, v, set]) => (
              <div key={label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{v}</span>
                </div>
                <Slider aria-label={label} min={1} max={8} step={1} value={[v]} onValueChange={([n]) => set(n)} />
              </div>
            ))}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Tile shape</span>
              <Segmented<TileShape>
                label="Tile shape"
                value={shape}
                options={[
                  { value: "any", label: "Any" },
                  { value: "square", label: "1:1" },
                  { value: "4:5", label: "4:5" },
                  { value: "3:4", label: "3:4" },
                ]}
                onChange={setShape}
              />
              <span className="text-xs text-muted-foreground">{SHAPE_HINT[shape]}</span>
            </div>
          </Section>
          <Section title="Numbering" hint={order === "posting" ? "Post tile 1 first. A profile grid shows the newest post first, so the picture comes out the right way round." : "Left to right, top to bottom. Good for carousels and prints."}>
            <Segmented
              label="Numbering"
              value={order}
              options={[
                { value: "reading", label: "Left to right" },
                { value: "posting", label: "Posting order" },
              ]}
              onChange={setOrder}
            />
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button size="lg" disabled={!grid || saving || cols * rows < 2} onClick={save}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Download />} Download {cols * rows} tiles
            </Button>
            <p className="text-xs text-muted-foreground">A zip with one file per tile, numbered, in the same format as your image.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
