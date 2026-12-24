"use client";

import { useEffect, useRef } from "react";
import { FOLDERS, KIND, WIDE } from "../folders";
import { lines } from "./lines";
import { picture } from "./picture";
import { pixels } from "./pixels";
import { hex, type Painter, type Scene } from "./scene";

const KINDS = { lines, pixels, picture };
export type BehindKind = keyof typeof KINDS;

/** A moving background behind the folders, on one canvas. It rests at a few frames a second, and stops off the screen. */
export function Behind({ kind, open }: { kind: BehindKind; open: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef({ open, painter: null as Painter | null, wake: () => {} });

  useEffect(() => {
    const el = ref.current!;
    const page = el.parentElement!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let ctx: CanvasRenderingContext2D;
    let nap: ReturnType<typeof setTimeout> | undefined;
    let seen = true;
    const step = (t: number) => {
      frame = 0;
      const moving = now.current.painter?.draw(ctx, t, calm);
      if (calm || !seen) return;
      if (moving) frame = requestAnimationFrame(step);
      // Nothing new happens: a few small steps a second are enough.
      else nap = setTimeout(() => (frame = requestAnimationFrame(step)), now.current.painter?.nap);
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
      // Stacked folders hide what is behind them, so it ends a little below the first. The colour goes on beside them, and
      // the page gets longer when one opens.
      const h = wide ? page.clientHeight : kind === "pixels" ? page.clientHeight + 420 : top + 60;
      const scene: Scene = {
        w,
        h,
        top,
        text: Math.round(page.querySelector(".home-say")!.getBoundingClientRect().bottom - box.top),
        wake,
        dark: document.documentElement.classList.contains("dark"),
        at: (i) => (wide ? { x: list.left - box.left + list.width * (0.095 + i * 0.081), y: top + 40 } : { x: list.left - box.left + list.width * (((i % 3) + 0.5) / 3), y: top }),
        colour: (i) => hex(KIND[FOLDERS[i].id]),
        sign: (i) => drawer.children[i]?.querySelector<SVGElement>(".home-front svg") ?? null,
      };
      const painter = KINDS[kind](scene);
      now.current.painter = painter;
      const { box: b } = painter;
      const sharp = b.dot ? 1 / b.dot : Math.min(devicePixelRatio, 1.5);
      el.width = Math.round(b.w * sharp);
      el.height = Math.round(b.h * sharp);
      Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, imageRendering: b.dot ? "pixelated" : "" });
      ctx = el.getContext("2d")!;
      if (!b.dot) ctx.setTransform(sharp, 0, 0, sharp, -b.x * sharp, -b.y * sharp);
      if (now.current.open >= 0) now.current.painter.open(now.current.open, performance.now());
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
    see.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(nap);
      size.disconnect();
      mode.disconnect();
      see.disconnect();
    };
  }, [kind]);

  useEffect(() => {
    if (now.current.open === open) return;
    now.current.open = open;
    now.current.painter?.open(open, performance.now());
    now.current.wake();
  }, [open]);

  return <canvas ref={ref} className="home-behind" data-kind={kind} aria-hidden="true" />;
}
