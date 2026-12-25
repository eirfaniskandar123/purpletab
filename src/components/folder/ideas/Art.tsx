"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { noise } from "@/components/home/behind/scene";
import type { ImageTool } from "../image-tools";
import { PHOTO_ART } from "../photo-art";

const COLS = 16;
const ROWS = 12;
const HALF = 170;
/** The folder's blues. */
const BLUES = [
  [83, 160, 253],
  [111, 175, 255],
  [65, 143, 234],
  [168, 207, 255],
];

/** What a tool does to the photo. Without a tool it is the photo as it was. */
export function Art({ tool, sample }: { tool: ImageTool | null; sample: boolean }) {
  return (
    <div className="fp-art fp-play" data-sample={sample || undefined} style={{ "--fp-wait": "0.1s" } as CSSProperties} aria-hidden="true">
      {tool ? (PHOTO_ART[tool.slug] ?? <tool.icon className="fp-icon" />) : <i className="fp-photo" style={{ inset: 0 }} />}
    </div>
  );
}

/** The same, and one picture turns into the next in squares. */
export function PixelArt({ tool, sample }: { tool: ImageTool | null; sample: (slug: string) => boolean }) {
  const [shown, setShown] = useState(tool);
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ to: tool, start: 0, frame: 0 });

  useEffect(() => {
    const s = now.current;
    if (s.to === tool) return;
    s.to = tool;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(tool);
    const t = performance.now();
    const past = t - s.start;
    // Still covering: the newer one takes its place. Clearing again: the squares come back from where they are.
    if (s.frame && past < HALF) return;
    s.start = s.frame ? t - Math.max(0, 2 * HALF - past) : t;
    cancelAnimationFrame(s.frame);
    const pen = canvas.current!.getContext("2d")!;
    const image = pen.createImageData(COLS, ROWS);
    let swapped = false;
    const step = (at: number) => {
      const p = (at - s.start) / HALF;
      if (p >= 1 && !swapped) {
        swapped = true;
        setShown(s.to);
      }
      for (let i = 0; i < COLS * ROWS; i++) {
        const n = noise(i + 40) * 0.6 + ((i % COLS) / COLS) * 0.4;
        const on = p < 1 ? n < p : n > p - 1.15;
        image.data.set([...BLUES[(noise(i) * 4) | 0], on ? 255 : 0], i * 4);
      }
      pen.putImageData(image, 0, 0);
      s.frame = p < 2.15 ? requestAnimationFrame(step) : 0;
    };
    s.frame = requestAnimationFrame(step);
  }, [tool]);
  useEffect(() => () => cancelAnimationFrame(now.current.frame), []);

  return (
    <div className="fi-pix">
      <Art key={shown?.slug ?? "photo"} tool={shown} sample={!!shown && sample(shown.slug)} />
      <canvas ref={canvas} width={COLS} height={ROWS} aria-hidden="true" />
    </div>
  );
}
