"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { loadEngine } from "./MediaParts";

const COUNT = 14;
const [TILE, TALL] = [80, 96];

/** Small pictures from the whole video, made once per file. Leave the file out when it has no picture. */
export function useFilmstrip(file: File | null): { canvas: HTMLCanvasElement | null; ready: number } {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (!file) return;
    const c = document.createElement("canvas");
    [c.width, c.height] = [COUNT * TILE, TALL];
    const stop = new AbortController();
    setCanvas(c);
    void loadEngine()
      .then((e) => e.filmstrip(file, c, COUNT, stop.signal))
      .then(() => !stop.signal.aborted && setReady((n) => n + 1))
      .catch(() => {}); // the strip is there to help, the tool works without it
    return () => stop.abort();
  }, [file]);
  return { canvas, ready };
}
export type Film = ReturnType<typeof useFilmstrip>;

/** The pictures side by side. A narrow strip shows fewer of them, so each still sits at its own time. */
export function Filmstrip({ film: { canvas, ready }, className }: { film: Film; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tiles, setTiles] = useState(COUNT);
  useEffect(() => {
    const c = ref.current!;
    const measure = () => {
      if (c.clientWidth) setTiles(Math.max(3, Math.min(COUNT, Math.round(c.clientWidth / ((c.clientHeight * TILE) / TALL)))));
    };
    measure();
    const o = new ResizeObserver(measure);
    o.observe(c);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const x = ref.current?.getContext("2d");
    if (!x || !canvas || !ready) return;
    for (let i = 0; i < tiles; i++) x.drawImage(canvas, Math.floor(((i + 0.5) / tiles) * COUNT) * TILE, 0, TILE, TALL, i * TILE, 0, TILE, TALL);
  }, [canvas, ready, tiles]);
  return <canvas ref={ref} width={tiles * TILE} height={TALL} aria-hidden="true" className={cn("size-full", className)} />;
}

/** The first picture, next to the file's name. */
export function FilmThumb({ film: { canvas, ready }, className }: { film: Film; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas && ready) ref.current?.getContext("2d")?.drawImage(canvas, 0, 0);
  }, [canvas, ready]);
  return <canvas ref={ref} width={TILE} height={TALL} aria-hidden="true" className={className} />;
}
