"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SquareSplitHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Drag across the picture to compare. `before` shows on the left of the line, `after` on the right. Both layers fill
 * the same box, so give each one `block size-full` (or place it inside the box yourself). On a phone a vertical
 * swipe still scrolls the page; only the handle takes every touch.
 */
export function CompareView({
  width,
  height,
  before,
  after,
  label = "Before and after",
  maxHeight = 420,
  className,
}: {
  width: number;
  height: number;
  before: ReactNode;
  after: ReactNode;
  label?: string;
  maxHeight?: number;
  className?: string;
}) {
  const [split, setSplit] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const w = Math.max(1, width);
  const h = Math.max(1, height);

  const moveTo = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r && r.width) setSplit(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className={cn("relative mx-auto max-w-full cursor-ew-resize select-none overflow-hidden rounded-lg bg-checker [touch-action:pan-y]", className)}
      style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, ${Math.round((maxHeight * w) / h)}px)` }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        moveTo(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && moveTo(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <div className="absolute inset-0">{after}</div>
      {/* Its own checker, so where `before` is smaller (a photo inside a new frame) the after layer doesn't show through. */}
      <div className="absolute inset-0 bg-checker" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
        {before}
      </div>
      <span className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.35)]" style={{ left: `${split}%` }} />
      <button
        type="button"
        role="slider"
        aria-label="Before and after"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        aria-valuetext={`${Math.round(split)}% before`}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 20 : 5;
          const next = { ArrowLeft: split - step, ArrowDown: split - step, ArrowRight: split + step, ArrowUp: split + step, Home: 0, End: 100 }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          setSplit(Math.max(0, Math.min(100, next)));
        }}
        className="absolute top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full border border-border bg-card text-foreground shadow-md"
        style={{ left: `clamp(20px, ${split}%, calc(100% - 20px))` }}
      >
        <SquareSplitHorizontal className="size-4" aria-hidden="true" />
      </button>
      <span className={cn("pointer-events-none absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white transition-opacity", split < 12 && "opacity-0")}>
        Before
      </span>
      <span className={cn("pointer-events-none absolute right-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white transition-opacity", split > 88 && "opacity-0")}>
        After
      </span>
    </div>
  );
}

/** A CompareView of two canvases. `draw` fills them (it gets both, already in the page) after every render. */
export function CanvasCompare({
  width,
  height,
  draw,
  label,
  maxHeight,
  className,
}: {
  width: number;
  height: number;
  draw: (before: HTMLCanvasElement, after: HTMLCanvasElement) => void;
  label?: string;
  maxHeight?: number;
  className?: string;
}) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (before.current && after.current) draw(before.current, after.current);
  });
  return (
    <CompareView
      width={width}
      height={height}
      label={label}
      maxHeight={maxHeight}
      className={className}
      before={<canvas ref={before} aria-label="Before" className="block size-full" />}
      after={<canvas ref={after} aria-label="After" className="block size-full" />}
    />
  );
}
