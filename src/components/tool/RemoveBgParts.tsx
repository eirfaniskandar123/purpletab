"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Segmented } from "@/components/ui/segmented";
import type { Fit, GridMask, Thing } from "@/lib/image/select";

/** One colour per area the scan finds, so the outlines and the list match. */
export const THING_COLOURS: [number, number, number][] = [
  [242, 90, 24],
  [37, 99, 235],
  [22, 163, 74],
  [147, 51, 234],
  [219, 39, 119],
  [234, 179, 8],
  [13, 148, 136],
  [220, 38, 38],
];
export const thingColour = (i: number) => THING_COLOURS[i % THING_COLOURS.length];
const css = ([r, g, b]: [number, number, number]) => `rgb(${r} ${g} ${b})`;

/**
 * Highlights on top of the preview, drawn on the AI's grid and stretched over the image: every area the scan found in
 * its own colour, or just the thing under the pointer.
 */
export function SelectOverlay({ hover, things, active }: { hover: GridMask | null; things: Thing[] | null; active: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const first = things?.[0]?.mask ?? hover;
    if (!c || !first) return;
    c.width = first.gw;
    c.height = first.gh;
    const x = c.getContext("2d")!;
    const img = x.createImageData(first.gw, first.gh);
    // A light fill with a solid line around it. The fill follows the AI's confidence, so edges stay soft, not blocky.
    const put = (m: GridMask, [r, g, b]: [number, number, number], fill: number) => {
      const { gw, gh, a } = m;
      const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < gw && y < gh && a[y * gw + x] > 128;
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const i = y * gw + x;
          if (a[i] <= 120) continue;
          // A line only where the area really ends: a lone unsure cell has fewer than two neighbours inside.
          const around = +inside(x - 1, y) + +inside(x + 1, y) + +inside(x, y - 1) + +inside(x, y + 1);
          const edge = inside(x, y) && around < 4 && around >= 2;
          const soft = Math.min(1, (a[i] - 120) / 24);
          img.data.set([r, g, b, edge ? 235 : Math.round(fill * soft)], i * 4);
        }
      }
    };
    if (things) things.forEach((t, i) => put(t.mask, thingColour(i), i === active ? 130 : 70));
    else if (hover) put(hover, THING_COLOURS[0], 90);
    x.putImageData(img, 0, 0);
  }, [hover, things, active]);
  if (!hover && !things) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 block size-full" />;
}

/** A small picture of one area: the photo, cut to the area and fitted into a square. */
function ThingThumb({ image, mask, fit }: { image: HTMLCanvasElement; mask: GridMask; fit: Fit }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let gx0 = mask.gw;
    let gy0 = mask.gh;
    let gx1 = 0;
    let gy1 = 0;
    for (let i = 0; i < mask.a.length; i++) {
      if (mask.a[i] <= 128) continue;
      const gx = i % mask.gw;
      const gy = (i / mask.gw) | 0;
      gx0 = Math.min(gx0, gx);
      gy0 = Math.min(gy0, gy);
      gx1 = Math.max(gx1, gx + 1);
      gy1 = Math.max(gy1, gy + 1);
    }
    if (gx0 >= gx1) return;
    const cell = 4 / fit.s; // picture pixels per grid cell
    const [x0, y0, w, h] = [gx0 * cell, gy0 * cell, (gx1 - gx0) * cell, (gy1 - gy0) * cell];
    const side = c.width;
    const k = side / Math.max(w, h);
    const [dx, dy, dw, dh] = [(side - w * k) / 2, (side - h * k) / 2, w * k, h * k];
    const x = c.getContext("2d")!;
    x.clearRect(0, 0, side, side);
    x.imageSmoothingQuality = "high";
    x.drawImage(image, x0, y0, w, h, dx, dy, dw, dh);
    const m = document.createElement("canvas");
    m.width = mask.gw;
    m.height = mask.gh;
    const mx = m.getContext("2d")!;
    const img = mx.createImageData(mask.gw, mask.gh);
    for (let i = 0; i < mask.a.length; i++) img.data[i * 4 + 3] = mask.a[i] > 128 ? 255 : 0;
    mx.putImageData(img, 0, 0);
    x.globalCompositeOperation = "destination-in";
    x.drawImage(m, gx0, gy0, gx1 - gx0, gy1 - gy0, dx, dy, dw, dh);
    x.globalCompositeOperation = "source-over";
  }, [image, mask, fit]);
  return <canvas ref={ref} width={88} height={88} aria-hidden="true" className="size-11 shrink-0 rounded-lg bg-checker [--checker-size:10px]" />;
}

/** The scan's areas, each with a small picture and Keep or Remove. */
export function ThingList({
  things,
  kept,
  image,
  fit,
  onSet,
  onHover,
}: {
  things: Thing[];
  kept: boolean[];
  image: HTMLCanvasElement;
  fit: Fit;
  onSet: (i: number, keep: boolean) => void;
  onHover: (i: number) => void;
}) {
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Things in your picture">
      {things.map((t, i) => (
        <li
          key={i}
          className="flex items-center gap-2.5 rounded-xl border border-border p-1.5"
          onPointerEnter={() => onHover(i)}
          onPointerLeave={() => onHover(-1)}
        >
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: css(thingColour(i)) }} aria-hidden="true" />
          <ThingThumb image={image} mask={t.mask} fit={fit} />
          <span className="flex min-w-0 flex-1 flex-col text-sm">
            Area {i + 1}
            <span className="text-xs text-muted-foreground">{kept[i] ? "Kept" : "Removed"}</span>
          </span>
          <Segmented
            label={`Area ${i + 1}`}
            value={kept[i] ? "keep" : "remove"}
            options={[
              { value: "keep", label: "Keep" },
              { value: "remove", label: "Remove" },
            ]}
            onChange={(v) => v === (kept[i] ? "remove" : "keep") && onSet(i, v === "keep")}
            className="w-auto [&_button]:px-2.5"
          />
        </li>
      ))}
    </ul>
  );
}

/** The card over the preview while an AI gets ready or works. progress is 0 to 1; leave it out for a spinner. */
export function BusyCard({
  title,
  text,
  progress,
  detail,
  children,
}: {
  title: string;
  text?: string;
  progress?: number;
  detail?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-card/70 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-lg" role="status" aria-live="polite">
        {progress === undefined && !children && <LoaderCircle className="mb-2 size-6 animate-spin" aria-hidden="true" />}
        <p className="font-semibold">{title}</p>
        {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
        {progress !== undefined && (
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full rounded-full bg-foreground transition-[width]" style={{ width: `${Math.min(1, progress) * 100}%` }} />
          </div>
        )}
        {detail && <p className="mt-2 font-mono text-xs text-muted-foreground">{detail}</p>}
        {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}
