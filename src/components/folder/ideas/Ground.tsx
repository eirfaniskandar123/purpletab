"use client";

import { useEffect, useRef } from "react";
import { GROUND, hex, mix, noise } from "@/components/home/behind/scene";
import { SHADES } from "@/components/home/shades";

/** The homepage's squares in the folder's colour, as if that folder is still open. They fall apart towards the bottom. Drawn once, so it costs nothing. */
export function Ground({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const box = el.parentElement!;
    const draw = () => {
      const size = innerWidth < 760 ? 24 : 39;
      const cols = Math.ceil(box.clientWidth / size);
      const rows = Math.ceil(box.clientHeight / size);
      if (el.width === cols && el.height === rows && el.dataset.dark === String(isDark())) return;
      Object.assign(el, { width: cols, height: rows });
      el.dataset.dark = String(isDark());
      Object.assign(el.style, { width: `${cols * size}px`, height: `${rows * size}px` });
      const pen = el.getContext("2d")!;
      const image = pen.createImageData(cols, rows);
      const ground = isDark() ? GROUND.dark : GROUND.light;
      const tones = [0.1, 0.13, 0.16, 0.2].map((t) => mix(ground, hex(SHADES[id][0]), t));
      for (let i = 0; i < cols * rows; i++) {
        const left = rows - 1 - ((i / cols) | 0);
        const v = noise(i);
        image.data.set([...tones[v < 0.3 ? 0 : v < 0.72 ? 1 : v < 0.94 ? 2 : 3], noise(i + 11) < (left + 0.6) / 6 ? 255 : 0], i * 4);
      }
      pen.putImageData(image, 0, 0);
    };
    const isDark = () => document.documentElement.classList.contains("dark");
    draw();
    const size = new ResizeObserver(draw);
    size.observe(box);
    const mode = new MutationObserver(draw);
    mode.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => {
      size.disconnect();
      mode.disconnect();
    };
  }, [id]);
  return <canvas ref={ref} className="fi-ground" aria-hidden="true" />;
}
