"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { hex, mix, noise } from "@/components/home/behind/scene";
import { SHADES } from "@/components/home/shades";

const COLS = 16;
const ROWS = 12;
/** How long the squares take to cover the picture, and again to clear. */
const HALF = 170;

/** What a tool does, or the folder's own picture without one. When `at` changes, one picture turns into the next in squares of the folder's colour. */
export function PixelArt({ id, at, art }: { id: string; at: string | null; art: ReactNode }) {
  const [shown, setShown] = useState({ at, art });
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ to: { at, art }, start: 0, frame: 0 });

  useEffect(() => {
    const s = now.current;
    if (s.to.at === at) return;
    s.to = { at, art };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(s.to);
    const t = performance.now();
    const past = t - s.start;
    // Still covering: the newer one takes its place. Clearing again: the squares come back from where they are.
    if (s.frame && past < HALF) return;
    s.start = s.frame ? t - Math.max(0, 2 * HALF - past) : t;
    cancelAnimationFrame(s.frame);
    const pen = canvas.current!.getContext("2d")!;
    const image = pen.createImageData(COLS, ROWS);
    const [front, back, lit] = SHADES[id].map(hex);
    const tones = [front, lit, back, mix(front, [255, 255, 255], 0.5)];
    let swapped = false;
    const step = (time: number) => {
      const p = (time - s.start) / HALF;
      if (p >= 1 && !swapped) {
        swapped = true;
        setShown(s.to);
      }
      for (let i = 0; i < COLS * ROWS; i++) {
        const n = noise(i + 40) * 0.6 + ((i % COLS) / COLS) * 0.4;
        const on = p < 1 ? n < p : n > p - 1.15;
        image.data.set([...tones[(noise(i) * 4) | 0], on ? 255 : 0], i * 4);
      }
      pen.putImageData(image, 0, 0);
      s.frame = p < 2.15 ? requestAnimationFrame(step) : 0;
    };
    s.frame = requestAnimationFrame(step);
  }, [id, at, art]);
  useEffect(() => () => cancelAnimationFrame(now.current.frame), []);

  return (
    <div className="fp-pix">
      <div key={shown.at ?? "rest"} className="fp-art fp-play" style={{ "--fp-wait": "0.1s" } as CSSProperties}>
        {shown.art}
      </div>
      <canvas ref={canvas} width={COLS} height={ROWS} />
    </div>
  );
}
