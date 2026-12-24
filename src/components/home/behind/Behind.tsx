"use client";

import { useEffect, useRef } from "react";
import { FOLDERS, KIND, WIDE } from "../folders";
import { picture } from "./picture";
import { pixels } from "./pixels";
import { ACROSS, hex, type Painter, type Scene } from "./scene";

const LAYERS = [pixels, picture];
/** Time between two frames while nothing new happens: a few squares blink slowly. */
const NAP = 110;

/**
 * The moving background behind the folders. The page changes colour in squares that spread from the open folder, and small
 * squares on the same grid fly together into its sign. At rest it is the logo, very faint. It stops off the screen.
 */
export function Behind({ open }: { open: number }) {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const now = useRef({ open, painters: [] as Painter[], wake: () => {} });

  useEffect(() => {
    const canvases = [back.current!, front.current!];
    const page = canvases[0].parentElement!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pens: CanvasRenderingContext2D[] = [];
    let frame = 0;
    let nap: ReturnType<typeof setTimeout> | undefined;
    let seen = true;
    const step = (t: number) => {
      frame = 0;
      const moving = now.current.painters.map((p, i) => p.draw(pens[i], t, calm)).includes(true);
      if (calm || !seen) return;
      if (moving) frame = requestAnimationFrame(step);
      else nap = setTimeout(() => (frame = requestAnimationFrame(step)), NAP);
    };
    const wake = () => {
      clearTimeout(nap);
      frame ||= requestAnimationFrame(step);
    };
    now.current.wake = wake;

    const setUp = () => {
      const w = page.clientWidth;
      const drawer = page.querySelector<HTMLElement>(".home-folders")!;
      const list = drawer.getBoundingClientRect();
      const box = page.getBoundingClientRect();
      const top = Math.round(list.top - box.top);
      const wide = matchMedia(WIDE).matches;
      const small = w < 760;
      const unit = Math.max(6, Math.floor(small ? (w * 0.62) / ACROSS : Math.min((top - 92) / ACROSS, (w * 0.36) / ACROSS)));
      const scene: Scene = {
        w,
        // On phones the page gets longer when a folder opens.
        h: page.clientHeight + (wide ? 0 : 420),
        top,
        unit,
        size: unit * (small ? 2 : 3),
        dark: document.documentElement.classList.contains("dark"),
        at: (i) => (wide ? { x: list.left - box.left + list.width * (0.095 + i * 0.081), y: top + 40 } : { x: list.left - box.left + list.width * (((i % 3) + 0.5) / 3), y: top }),
        colour: (i) => hex(KIND[FOLDERS[i].id]),
        sign: (i) => drawer.children[i]?.querySelector<SVGElement>(".home-front svg") ?? null,
        wake,
      };
      now.current.painters = LAYERS.map((make) => make(scene));
      pens = now.current.painters.map(({ box: b }, i) => {
        const el = canvases[i];
        const sharp = b.dot ? 1 / b.dot : Math.min(devicePixelRatio, 1.5);
        el.width = Math.round(b.w * sharp);
        el.height = Math.round(b.h * sharp);
        Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, imageRendering: b.dot ? "pixelated" : "" });
        const pen = el.getContext("2d")!;
        if (!b.dot) pen.setTransform(sharp, 0, 0, sharp, -b.x * sharp, -b.y * sharp);
        return pen;
      });
      if (now.current.open >= 0) for (const p of now.current.painters) p.open(now.current.open, performance.now());
      wake();
    };
    setUp();
    let w = page.clientWidth;
    let h = innerHeight;
    // Opening a folder on a phone makes the page longer. Only a new width, or a much new height, starts over.
    const size = new ResizeObserver(() => {
      if (page.clientWidth === w && Math.abs(innerHeight - h) < 120) return;
      w = page.clientWidth;
      h = innerHeight;
      setUp();
    });
    size.observe(page);
    const mode = new MutationObserver(setUp);
    mode.observe(document.documentElement, { attributeFilter: ["class"] });
    const see = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) wake();
    });
    see.observe(page);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(nap);
      size.disconnect();
      mode.disconnect();
      see.disconnect();
    };
  }, []);

  useEffect(() => {
    if (now.current.open === open) return;
    now.current.open = open;
    for (const p of now.current.painters) p.open(open, performance.now());
    now.current.wake();
  }, [open]);

  return (
    <>
      <canvas ref={back} className="home-behind" aria-hidden="true" />
      <canvas ref={front} className="home-behind" aria-hidden="true" />
    </>
  );
}
