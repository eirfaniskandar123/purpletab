"use client";

import { Download, LoaderCircle, Lock, Redo2, RotateCcw, ScanSearch, SquareSplitHorizontal, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { PLAIN_BORDER, borderMatch, buildAlpha, detectBackground, rgbToHex, type Rgb } from "@/lib/image/background";
import {
  beginStroke,
  blend,
  dab,
  line,
  newLayer,
  paintMask,
  replay,
  type BrushMode,
  type Layer,
  type LayerOp,
  type Rect,
  type Stroke,
} from "@/lib/image/brush";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import {
  SAM_TOTAL,
  expandMask,
  findThing,
  inMask,
  loadSelectModel,
  readPicture,
  scanPicture,
  thingAt,
  type Fit,
  type GridMask,
  type Reading,
  type Thing,
} from "@/lib/image/select";
import { AI_TOTAL, findSubject, loadSubjectModel, mb } from "@/lib/image/subject";
import { stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { getTool } from "@/tools/registry";
import { BusyCard, SelectOverlay, ThingList } from "./RemoveBgParts";
import { ContinueWith, FileBar, ImageIntake, baseName, useSingleImage } from "./SingleImage";

/** Big photos are worked on at up to this size, so every change previews in a moment. */
const WORK_MAX = 3000;
const ZOOMS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
const ZOOM_MAX = 4;

type Mode = "auto" | "plain";
type Tool = BrushMode | "area" | "select";
type Fill = "none" | "white" | "colour";
type Ai =
  | { state: "idle" }
  | { state: "loading"; got: number; total: number }
  | { state: "finding" }
  | { state: "ready" }
  | { state: "error"; message: string };
type Sam =
  | { state: "idle" }
  | { state: "loading"; got: number; total: number }
  | { state: "reading" }
  | { state: "ready"; reading: Reading }
  | { state: "error" };
type Scan = { state: "idle" } | { state: "scanning"; done: number; total: number } | { state: "done" } | { state: "error" };
/**
 * Everything undo can take back: a brush stroke, a click that removes an area of one colour (Plain background), or a
 * thing kept or removed with Select.
 */
type Action =
  | { kind: "stroke"; stroke: Stroke }
  | { kind: "area"; x: number; y: number }
  | { kind: "mask"; mode: BrushMode; mask: GridMask; fit: Fit };
type History = { past: Action[]; future: Action[] };
const EMPTY: History = { past: [], future: [] };

/** Select's masks scaled up to the picture, kept while the mask is in use, so undo doesn't redo the work. */
const grown = new WeakMap<GridMask, Uint8ClampedArray>();
function grow(mask: GridMask, fit: Fit): Uint8ClampedArray {
  let a = grown.get(mask);
  if (!a) {
    a = expandMask(mask, fit);
    grown.set(mask, a);
  }
  return a;
}

/** How much of a mask the result keeps now: 0 (all removed) to 1 (all kept). Read on the mask's grid, which is plenty. */
function keptShare(image: ImageData, mask: GridMask, fit: Fit): number {
  const px = image.data;
  const cell = 4 / fit.s;
  let sum = 0;
  let n = 0;
  for (let gy = 0; gy < mask.gh; gy++) {
    const y = Math.min(fit.h - 1, Math.floor((gy + 0.5) * cell));
    for (let gx = 0; gx < mask.gw; gx++) {
      if (mask.a[gy * mask.gw + gx] <= 128) continue;
      const x = Math.min(fit.w - 1, Math.floor((gx + 0.5) * cell));
      sum += px[(y * fit.w + x) * 4 + 3];
      n++;
    }
  }
  return n ? sum / n / 255 : 0;
}

interface Src {
  canvas: HTMLCanvasElement;
  data: ImageData;
  w: number;
  h: number;
  bg: Rgb;
  /** The edges are almost all one colour, so Plain background will do. */
  plain: boolean;
}

export function RemoveBgTool() {
  const accept = getTool("remove-background")!.accept!;
  const { file, error, onFiles, reset } = useSingleImage(accept);
  const [src, setSrc] = useState<Src | null>(null);
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<Mode>("auto");
  const [keepBg, setKeepBg] = useState(false);
  const [ai, setAi] = useState<Ai>({ state: "idle" });
  const [aiAlpha, setAiAlpha] = useState<Uint8ClampedArray | null>(null);
  const [tolerance, setTolerance] = useState(14);
  const [softness, setSoftness] = useState(25);
  const [global, setGlobal] = useState(false);
  const [hist, setHist] = useState<History>(EMPTY);
  const history = hist.past;
  const future = hist.future;
  const push = (a: Action) => setHist((h) => ({ past: [...h.past, a], future: [] }));
  const [tool, setTool] = useState<Tool>("erase");
  const [brush, setBrush] = useState(40);
  const [zoom, setZoom] = useState(0);
  const [fit, setFit] = useState(1);
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const [fill, setFill] = useState<Fill>("none");
  const [colour, setColour] = useState("#f25a18");
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  // On a touch screen the image fills most of the screen. Until you pick a tool yourself, a swipe over it scrolls the page.
  const [armed, setArmed] = useState(false);
  const tap = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);

  // Select: the second AI, which finds the thing you click on.
  const [sam, setSam] = useState<Sam>({ state: "idle" });
  const [scan, setScan] = useState<Scan>({ state: "idle" });
  const [things, setThings] = useState<Thing[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [hover, setHover] = useState<{ mask: GridMask; thing: number } | null>(null);
  const [listHover, setListHover] = useState(-1);
  const [picking, setPicking] = useState(false);
  const [measured, setMeasured] = useState(0);
  const samRun = useRef(0);
  const hoverWant = useRef<{ x: number; y: number } | null>(null);
  const hoverBusy = useRef(false);

  const view = useRef<HTMLCanvasElement>(null);
  const orig = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<Layer | null>(null);
  const painted = useRef(0);
  const out = useRef<{ image: ImageData; base: Uint8ClampedArray } | null>(null);
  const drawing = useRef<Stroke | null>(null);
  const aiRun = useRef(0);

  // Open the image, and pick the mode: Plain background for one-colour edges (logos), the AI for everything else.
  useEffect(() => {
    setSrc(null);
    setLoadError("");
    aiRun.current++;
    samRun.current++;
    setAiAlpha(null);
    setAi({ state: "idle" });
    setSam({ state: "idle" });
    setScan({ state: "idle" });
    setThings(null);
    setShowAll(false);
    setHover(null);
    setKeepBg(false);
    setHist(EMPTY);
    setCompare(false);
    setZoom(0);
    layer.current = null;
    setArmed(false);
    painted.current = 0;
    out.current = null;
    if (!file) return;
    let alive = true;
    fileToCanvas(file, WORK_MAX)
      .then((canvas) => {
        if (!alive) return;
        const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        const bg = detectBackground(data.data, canvas.width, canvas.height);
        const plain = borderMatch(data.data, canvas.width, canvas.height, bg) >= PLAIN_BORDER;
        layer.current = newLayer(canvas.width, canvas.height);
        setMode(plain ? "plain" : "auto");
        setTool(plain ? "area" : "erase");
        setSrc({ canvas, data, w: canvas.width, h: canvas.height, bg, plain });
      })
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "Couldn't open this image."));
    return () => {
      alive = false;
    };
  }, [file]);

  // Run the AI the first time Auto is shown for this image. A new image makes any older run's answer stale.
  useEffect(() => {
    if (mode !== "auto" || !src || aiAlpha || ai.state !== "idle") return;
    const run = ++aiRun.current;
    const live = () => run === aiRun.current;
    setAi({ state: "loading", got: 0, total: 1 });
    loadSubjectModel((got, total) => live() && setAi(got >= total ? { state: "finding" } : { state: "loading", got, total }))
      .then(() => {
        if (!live()) return;
        setAi({ state: "finding" });
        return findSubject(src.canvas, src.w, src.h).then((alpha) => {
          if (!live()) return;
          setAiAlpha(alpha);
          setAi({ state: "ready" });
        });
      })
      .catch(
        () =>
          live() &&
          setAi({
            state: "error",
            message: "Check your connection and try again, or use Plain background.",
          }),
      );
  }, [mode, src, aiAlpha, ai.state]);

  // Plain background settings, deferred a moment so slider drags stay smooth.
  const seeds = useMemo(() => history.flatMap((a) => (a.kind === "area" ? [{ x: a.x, y: a.y }] : [])), [history]);
  const [settled, setSettled] = useState({
    tolerance,
    softness,
    global,
    seeds,
  });
  useEffect(() => {
    const t = setTimeout(() => setSettled({ tolerance, softness, global, seeds }), 90);
    return () => clearTimeout(t);
  }, [tolerance, softness, global, seeds]);
  const plainAlpha = useMemo(
    () =>
      src && mode === "plain"
        ? buildAlpha(src.data.data, src.w, src.h, {
            background: src.bg,
            ...settled,
          })
        : null,
    [src, mode, settled],
  );
  const base = mode === "auto" ? aiAlpha : plainAlpha;
  // Taking the background colour out of soft edges only makes sense when the subject is what stays.
  const tint = mode === "plain" && src && !keepBg ? src.bg : null;

  // Brush strokes and Select's clicks: replayed when undo or redo changes them, painted straight away when you make them.
  const ops = useMemo(
    () =>
      history.flatMap((a): LayerOp[] =>
        a.kind === "stroke"
          ? [{ kind: "stroke", stroke: a.stroke }]
          : a.kind === "mask"
            ? [{ kind: "mask", mode: a.mode, alpha: () => grow(a.mask, a.fit) }]
            : [],
      ),
    [history],
  );
  const [layerVersion, setLayerVersion] = useState(0);
  useEffect(() => {
    if (!src || painted.current === ops.length) return;
    layer.current = replay(src.w, src.h, ops);
    painted.current = ops.length;
    setLayerVersion((v) => v + 1);
  }, [src, ops]);

  /** Writes the final pixels of one rectangle into the preview. */
  const paint = useCallback(
    (r: Rect) => {
      const o = out.current;
      const l = layer.current;
      const c = view.current;
      if (!src || !o || !l || !c) return;
      const d = src.data.data;
      const px = o.image.data;
      for (let y = r.y0; y < r.y1; y++) {
        for (let x = r.x0; x < r.x1; x++) {
          const i = y * src.w + x;
          // Keeping the background turns the cut-out inside out. The brushes and Select still act on what you see.
          const a = blend(keepBg ? 255 - o.base[i] : o.base[i], l, i);
          const k = i * 4;
          if (tint && a > 0 && a < 255 && d[k + 3] === 255) {
            const f = a / 255;
            for (let ch = 0; ch < 3; ch++) px[k + ch] = (d[k + ch] - tint[ch] * (1 - f)) / f;
          } else {
            px[k] = d[k];
            px[k + 1] = d[k + 1];
            px[k + 2] = d[k + 2];
          }
          px[k + 3] = Math.min(a, d[k + 3]);
        }
      }
      c.getContext("2d")!.putImageData(o.image, 0, 0, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
    },
    [src, tint, keepBg],
  );

  // Draw the whole preview when the cut-out underneath, or the strokes, change.
  useEffect(() => {
    const c = view.current;
    if (!src || !c) return;
    c.width = src.w;
    c.height = src.h;
    if (!base) {
      // While the AI gets ready, show the photo as it is.
      out.current = null;
      c.getContext("2d")!.putImageData(src.data, 0, 0);
      return;
    }
    out.current = { image: new ImageData(src.w, src.h), base };
    paint({ x0: 0, y0: 0, x1: src.w, y1: src.h });
    setMeasured((m) => m + 1);
  }, [src, base, paint, layerVersion]);

  // The original, under the comparison.
  useEffect(() => {
    const c = orig.current;
    if (!src || !c) return;
    c.width = src.w;
    c.height = src.h;
    c.getContext("2d")!.putImageData(src.data, 0, 0);
  }, [src, compare]);

  // Fit the image to the preview area.
  useEffect(() => {
    const el = stage.current;
    if (!el || !src) return;
    const ro = new ResizeObserver(() => setFit(Math.min((el.clientWidth - 24) / src.w, (el.clientHeight - 24) / src.h, 2)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [src]);
  const scale = zoom || fit;

  const ready = !!base && !!src;
  const canBrush = ready && !compare;
  const selecting = mode === "auto" && tool === "select";
  const reading = sam.state === "ready" ? sam.reading : null;

  // Get Select ready the first time you pick it: download it once, then read this picture.
  useEffect(() => {
    if (!selecting || !ready || sam.state !== "idle") return;
    const run = ++samRun.current;
    const live = () => run === samRun.current;
    setSam({ state: "loading", got: 0, total: SAM_TOTAL });
    loadSelectModel((got, total) => live() && setSam(got >= total ? { state: "reading" } : { state: "loading", got, total }))
      .then(() => {
        if (!live()) return;
        setSam({ state: "reading" });
        return readPicture(src.canvas, src.w, src.h).then((r) => live() && setSam({ state: "ready", reading: r }));
      })
      .catch(() => live() && setSam({ state: "error" }));
  }, [selecting, ready, sam.state, src]);

  const thingMap = useMemo(() => (things ? thingAt(things) : null), [things]);
  // Whether each thing the scan found is kept right now, for the list.
  const kept = useMemo(() => {
    void measured;
    const o = out.current;
    if (!things || !reading || !o) return things?.map(() => false) ?? [];
    return things.map((t) => keptShare(o.image, t.mask, reading.fit) >= 0.5);
  }, [things, reading, measured]);

  /** Keeps or removes one thing, as one step undo can take back. */
  const applyMask = (mask: GridMask, keep: boolean) => {
    const l = layer.current;
    if (!src || !reading || !l) return;
    const mode: BrushMode = keep ? "restore" : "erase";
    const r = paintMask(l, mode, grow(mask, reading.fit));
    if (r) paint(r);
    painted.current += 1;
    push({ kind: "mask", mode, mask, fit: reading.fit });
    setMeasured((m) => m + 1);
  };

  /** A click with Select: the thing under the point flips between kept and removed. */
  const selectAt = async (x: number, y: number) => {
    if (!reading || !out.current || picking) return;
    const run = samRun.current;
    let mask = hover && inMask(hover.mask, reading.fit, x, y) ? hover.mask : null;
    if (!mask) {
      setPicking(true);
      try {
        mask = (await findThing(reading, x, y)).mask;
      } catch {
        return;
      } finally {
        setPicking(false);
      }
      if (run !== samRun.current) return;
    }
    applyMask(mask, keptShare(out.current!.image, mask, reading.fit) < 0.5);
  };

  /** Shows the thing under the pointer. One question to the AI at a time; the newest point waits its turn. */
  const askHover = () => {
    const r = reading;
    const p = hoverWant.current;
    if (!r || !p || hoverBusy.current) return;
    hoverWant.current = null;
    hoverBusy.current = true;
    const run = samRun.current;
    findThing(r, p.x, p.y)
      .then(({ mask }) => run === samRun.current && setHover({ mask, thing: -1 }))
      .catch(() => undefined)
      .finally(() => {
        hoverBusy.current = false;
        askHover();
      });
  };
  const hoverAt = (x: number, y: number) => {
    if (!reading) return;
    if (things && thingMap) {
      const { gw, gh } = things[0].mask;
      const gx = Math.min(gw - 1, Math.floor((x * reading.fit.s) / 4));
      const gy = Math.min(gh - 1, Math.floor((y * reading.fit.s) / 4));
      const i = thingMap[gy * gw + gx];
      if (i >= 0) {
        hoverWant.current = null;
        if (hover?.thing !== i) setHover({ mask: things[i].mask, thing: i });
        return;
      }
    }
    // Still over the same thing: nothing to ask.
    if (hover && hover.thing < 0 && inMask(hover.mask, reading.fit, x, y)) return;
    hoverWant.current = { x, y };
    askHover();
  };
  const endHover = () => {
    hoverWant.current = null;
    setHover(null);
  };

  const startScan = () => {
    if (!reading) return;
    const run = samRun.current;
    setScan({ state: "scanning", done: 0, total: 64 });
    scanPicture(reading, 8, (done, total) => run === samRun.current && setScan({ state: "scanning", done, total }))
      .then((found) => {
        if (run !== samRun.current) return;
        setThings(found);
        setShowAll(true);
        setScan({ state: "done" });
      })
      .catch(() => run === samRun.current && setScan({ state: "error" }));
  };

  const toImage = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * src!.w,
      y: ((e.clientY - r.top) / r.height) * src!.h,
      rx: e.clientX - r.left,
      ry: e.clientY - r.top,
      width: r.width,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ready || e.button !== 0) return;
    const taps = tool === "area" || tool === "select";
    if (e.pointerType === "touch" && !armed && !compare && !taps) return;
    const p = toImage(e);
    if (compare) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSplit(Math.max(0, Math.min(100, (p.rx / p.width) * 100)));
      return;
    }
    if (taps) {
      // Acts on a tap, not when a drag starts, so a swipe still scrolls on a phone.
      if (tool === "select" ? selecting : mode === "plain") tap.current = { x: p.x, y: p.y, cx: e.clientX, cy: e.clientY };
      return;
    }
    const l = layer.current;
    if (!l) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const size = brush / scale;
    drawing.current = { mode: tool, size, points: [[p.x, p.y]] };
    beginStroke(l);
    const r = dab(l, tool, p.x, p.y, size);
    if (r) paint(r);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ready) return;
    const p = toImage(e);
    if (compare) {
      if (e.buttons & 1) setSplit(Math.max(0, Math.min(100, (p.rx / p.width) * 100)));
      return;
    }
    setCursor(tool === "area" || tool === "select" ? null : { x: p.rx, y: p.ry });
    if (selecting && e.pointerType === "mouse") hoverAt(p.x, p.y);
    const s = drawing.current;
    const l = layer.current;
    if (!s || !l) return;
    const [lx, ly] = s.points[s.points.length - 1];
    s.points.push([p.x, p.y]);
    const r = line(l, s.mode, lx, ly, p.x, p.y, s.size);
    if (r) paint(r);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const t = tap.current;
    tap.current = null;
    if (t && e.type === "pointerup" && Math.hypot(e.clientX - t.cx, e.clientY - t.cy) < 8) {
      if (tool === "select") void selectAt(t.x, t.y);
      else push({ kind: "area", x: Math.floor(t.x), y: Math.floor(t.y) });
    }
    const s = drawing.current;
    drawing.current = null;
    if (!s) return;
    painted.current += 1;
    push({ kind: "stroke", stroke: s });
    setMeasured((m) => m + 1);
  };

  const undo = useCallback(
    () =>
      setHist((h) =>
        h.past.length
          ? {
              past: h.past.slice(0, -1),
              future: [h.past[h.past.length - 1], ...h.future],
            }
          : h,
      ),
    [],
  );
  const redo = useCallback(() => setHist((h) => (h.future.length ? { past: [...h.past, h.future[0]], future: h.future.slice(1) } : h)), []);

  // Zoom keeps the point you zoom on (the pointer, or the middle of the preview) where it is.
  const now = useRef({ scale, fit });
  now.current = { scale, fit };
  const anchor = useRef<{ fx: number; fy: number; cx: number; cy: number } | null>(null);
  const zoomTo = useCallback((z: number, at?: { clientX: number; clientY: number }) => {
    const el = stage.current;
    const b = box.current;
    if (el && b) {
      const sr = el.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      const cx = at ? at.clientX : sr.left + sr.width / 2;
      const cy = at ? at.clientY : sr.top + sr.height / 2;
      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      anchor.current = { fx: clamp((cx - br.left) / br.width), fy: clamp((cy - br.top) / br.height), cx: cx - sr.left, cy: cy - sr.top };
    }
    const { fit } = now.current;
    const next = Math.min(ZOOM_MAX, z);
    now.current.scale = Math.max(fit, next);
    setZoom(next <= fit * 1.005 ? 0 : next);
  }, []);
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    const el = stage.current;
    const b = box.current;
    if (!a || !el || !b) return;
    const sr = el.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    el.scrollLeft += br.left + a.fx * br.width - (sr.left + a.cx);
    el.scrollTop += br.top + a.fy * br.height - (sr.top + a.cy);
  }, [scale]);
  const zoomBy = (dir: 1 | -1) => {
    const next = dir > 0 ? ZOOMS.find((z) => z > scale * 1.01) : [...ZOOMS].reverse().find((z) => z < scale * 0.99);
    zoomTo(!next || (dir < 0 && next <= fit) ? 0 : next);
  };
  // The zoom slider runs from Fit to 400%, evenly in steps that feel the same at any size.
  const span = Math.log(ZOOM_MAX / fit);
  const zoomPos = zoom && span > 0 ? Math.round((100 * Math.log(zoom / fit)) / span) : 0;

  // Ctrl (or Cmd) and the mouse wheel, or a pinch on a trackpad, zoom around the pointer. The wheel alone still scrolls.
  useEffect(() => {
    const el = stage.current;
    if (!el || !src) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomTo(now.current.scale * Math.exp(-d * 0.0025), e);
    };
    // Safari reports a trackpad pinch as gestures, not the wheel.
    let start = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      start = now.current.scale;
    };
    const onGesture = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      zoomTo(start * g.scale, g);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGesture);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGesture);
    };
  }, [src, zoomTo]);

  // Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y) for undo and redo; [ and ] change the brush size.
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, [contenteditable=true]") || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "y")) {
        e.preventDefault();
        if (k === "y" || e.shiftKey) redo();
        else undo();
      } else if (e.key === "[") setBrush((b) => Math.max(4, b - 6));
      else if (e.key === "]") setBrush((b) => Math.min(160, b + 6));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [src, undo, redo]);

  const fillColour = fill === "white" ? "#ffffff" : fill === "colour" ? colour : null;
  function compose(): HTMLCanvasElement | null {
    if (!src || !out.current) return null;
    const layerCanvas = document.createElement("canvas");
    layerCanvas.width = src.w;
    layerCanvas.height = src.h;
    layerCanvas.getContext("2d")!.putImageData(out.current.image, 0, 0);
    if (!fillColour) return layerCanvas;
    const c = document.createElement("canvas");
    c.width = src.w;
    c.height = src.h;
    const x = c.getContext("2d")!;
    x.fillStyle = fillColour;
    x.fillRect(0, 0, src.w, src.h);
    x.drawImage(layerCanvas, 0, 0);
    return c;
  }

  const name = file ? `${baseName(file)}-no-background.png` : "";
  const make = async () =>
    new File([await canvasToBlob(compose()!, "image/png")], name, {
      type: "image/png",
    });

  const removed = useMemo(() => {
    if (!plainAlpha) return null;
    let n = 0;
    for (let i = 0; i < plainAlpha.length; i++) if (plainAlpha[i] < 128) n++;
    const share = n / plainAlpha.length;
    return keepBg ? 1 - share : share;
  }, [plainAlpha, keepBg]);

  if (!file) return <ImageIntake accept={accept} onFiles={onFiles} error={error} title="Drop a photo, logo or screenshot" />;

  const tools: { value: Tool; label: string }[] =
    mode === "plain"
      ? [
          { value: "area", label: "Remove area" },
          { value: "erase", label: "Erase" },
          { value: "restore", label: "Restore" },
        ]
      : [
          { value: "select", label: "Select" },
          { value: "erase", label: "Erase" },
          { value: "restore", label: "Restore" },
        ];
  const busy = mode === "auto" && (ai.state === "loading" || ai.state === "finding" || ai.state === "idle");
  const warn = mode === "plain" && removed !== null && (removed < 0.02 || removed > 0.97);
  const brushes = tool === "erase" || tool === "restore";
  const overlayThing = listHover >= 0 && things ? listHover : (hover?.thing ?? -1);
  const overlayMask = listHover >= 0 && things ? things[listHover].mask : (hover?.mask ?? null);

  return (
    <div className="flex flex-col gap-6">
      <FileBar file={file} detail={src ? `${src.w} × ${src.h}` : "Opening…"} onReset={reset} />
      {loadError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
          {loadError}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <section
          aria-label="Preview"
          className="motion-enter flex min-w-0 flex-[999_1_560px] flex-col overflow-hidden rounded-2xl border border-border bg-card"
        >
          {/* The tools sit above the preview. */}
          <div
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border p-2.5"
            role="toolbar"
            aria-label="Touch up"
          >
            <div className="flex items-center gap-3">
              <Segmented
                label="Tool"
                value={tool}
                options={tools}
                onChange={(v) => (setTool(v), setCompare(false), setArmed(true), endHover())}
                className="w-auto [&_button]:whitespace-nowrap [&_button]:px-3"
              />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Size
                <Slider
                  aria-label="Brush size"
                  min={4}
                  max={160}
                  step={1}
                  value={[brush]}
                  onValueChange={([v]) => setBrush(v)}
                  className="w-20"
                  disabled={!brushes}
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" aria-label="Zoom out" disabled={!ready || zoom === 0} onClick={() => zoomBy(-1)}>
                  <ZoomOut />
                </Button>
                <Slider
                  aria-label="Zoom"
                  aria-valuetext={zoom ? `${Math.round(zoom * 100)}%` : "Fit"}
                  min={0}
                  max={100}
                  step={1}
                  value={[zoomPos]}
                  onValueChange={([v]) => zoomTo(v === 0 ? 0 : fit * Math.exp((v / 100) * span))}
                  className="w-16 sm:w-24"
                  disabled={!ready || span <= 0}
                />
                <Button variant="outline" size="sm" aria-label="Zoom in" disabled={!ready || scale >= ZOOM_MAX} onClick={() => zoomBy(1)}>
                  <ZoomIn />
                </Button>
                <button
                  type="button"
                  title="Fit to the preview"
                  className="w-11 rounded-md py-1 text-center font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none"
                  disabled={!zoom}
                  onClick={() => zoomTo(0)}
                  aria-live="polite"
                >
                  {zoom ? `${Math.round(zoom * 100)}%` : "Fit"}
                </button>
              </div>
              <div className="flex items-center gap-0.5">
                <Button variant="outline" size="sm" aria-label="Undo" disabled={!history.length} onClick={undo}>
                  <Undo2 />
                </Button>
                <Button variant="outline" size="sm" aria-label="Redo" disabled={!future.length} onClick={redo}>
                  <Redo2 />
                </Button>
              </div>
              <Button variant="outline" size="sm" aria-pressed={compare} disabled={!ready} onClick={() => setCompare((c) => !c)}>
                <SquareSplitHorizontal /> {compare ? "Comparing" : "Compare"}
              </Button>
            </div>
          </div>

          {selecting && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">
                {scan.state === "error"
                  ? "Couldn't finish looking. Try again, or click things one by one."
                  : "Click a thing to keep it. Click it again to remove it."}
              </span>
              {things ? (
                <Button variant="outline" size="sm" onClick={() => setShowAll((s) => !s)} aria-pressed={showAll}>
                  <ScanSearch /> {showAll ? "Hide outlines" : "Show outlines"}
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled={!reading || scan.state === "scanning"} onClick={startScan}>
                  <ScanSearch /> Show all things
                </Button>
              )}
            </div>
          )}

          <div ref={stage} className="relative flex h-[min(68vh,640px)] min-h-72 overflow-auto bg-muted/40">
            {src ? (
              <div
                ref={box}
                className={cn(
                  // Clipped, so the brush ring or the Compare handle never pushes past the image and adds a scrollbar.
                  "relative m-auto shrink-0 overflow-hidden bg-checker",
                  (compare || (armed && brushes)) && "touch-none",
                  compare
                    ? "cursor-ew-resize"
                    : tool === "area"
                      ? "cursor-crosshair"
                      : tool === "select"
                        ? picking
                          ? "cursor-wait"
                          : "cursor-pointer"
                        : "cursor-none",
                )}
                style={{
                  width: Math.round(src.w * scale),
                  height: Math.round(src.h * scale),
                  background: fillColour ?? undefined,
                }}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onPointerLeave={() => (setCursor(null), endHover())}
              >
                <canvas
                  ref={view}
                  aria-label={compare ? "Your image, before and after" : "Preview of your image"}
                  className="absolute inset-0 block size-full"
                />
                {selecting && !compare && (
                  <SelectOverlay hover={overlayMask} things={showAll ? things : null} active={overlayThing} />
                )}
                {compare && (
                  <>
                    <canvas
                      ref={orig}
                      aria-hidden="true"
                      className="absolute inset-0 block size-full"
                      style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                    />
                    <span
                      className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.35)]"
                      style={{ left: `${split}%` }}
                    />
                    <button
                      type="button"
                      role="slider"
                      aria-label="Before and after"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(split)}
                      aria-valuetext={`${Math.round(split)}% original`}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowLeft") setSplit((s) => Math.max(0, s - 5));
                        if (e.key === "ArrowRight") setSplit((s) => Math.min(100, s + 5));
                      }}
                      className="absolute top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-md"
                      style={{ left: `clamp(20px, ${split}%, calc(100% - 20px))` }}
                    >
                      <SquareSplitHorizontal className="size-4" aria-hidden="true" />
                    </button>
                    <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                      Before
                    </span>
                    <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                      After
                    </span>
                  </>
                )}
                {canBrush && brushes && cursor && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white outline outline-[1.5px] outline-black/70"
                    style={{
                      left: cursor.x,
                      top: cursor.y,
                      width: brush,
                      height: brush,
                    }}
                  />
                )}
              </div>
            ) : (
              !loadError && <LoaderCircle aria-label="Opening image" className="m-auto size-6 animate-spin text-muted-foreground" />
            )}

            {src && mode === "auto" && ai.state !== "ready" ? (
              ai.state === "error" ? (
                <BusyCard title="The AI didn't load" text={ai.message}>
                  <Button variant="outline" onClick={() => setAi({ state: "idle" })}>
                    Try again
                  </Button>
                  <Button variant="ghost" onClick={() => (setMode("plain"), setTool("area"))}>
                    Use Plain background
                  </Button>
                </BusyCard>
              ) : ai.state === "finding" ? (
                <BusyCard title="Finding the subject…" text="This takes a few seconds on most devices." />
              ) : (
                <BusyCard
                  title="Getting the AI ready"
                  text="Only the first time. Next time it starts right away."
                  progress={ai.state === "loading" ? ai.got / ai.total : 0}
                  detail={ai.state === "loading" ? `${mb(ai.got)} of ${mb(ai.total)} MB` : undefined}
                />
              )
            ) : (
              selecting &&
              ready &&
              (sam.state === "error" ? (
                <BusyCard title="Select didn't load" text="Check your connection and try again, or use Erase and Restore.">
                  <Button variant="outline" onClick={() => setSam({ state: "idle" })}>
                    Try again
                  </Button>
                  <Button variant="ghost" onClick={() => setTool("erase")}>
                    Use the brushes
                  </Button>
                </BusyCard>
              ) : sam.state === "loading" || sam.state === "idle" ? (
                <BusyCard
                  title="Getting Select ready"
                  text="Only the first time. Next time it starts right away."
                  progress={sam.state === "loading" ? sam.got / sam.total : 0}
                  detail={`${mb(sam.state === "loading" ? sam.got : 0)} of ${mb(sam.state === "loading" ? sam.total : SAM_TOTAL)} MB`}
                />
              ) : sam.state === "reading" ? (
                <BusyCard
                  title="Reading your picture…"
                  text="About 10 seconds on a computer, once per picture. Then each click is instant."
                />
              ) : scan.state === "scanning" ? (
                <BusyCard
                  title="Finding everything in the picture…"
                  text="About 15 seconds on a computer."
                  progress={scan.done / scan.total}
                />
              ) : null)
            )}
          </div>
          {warn && (
            <p className="m-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              {removed! < 0.02
                ? "Almost nothing was removed. Raise the tolerance, click the background with Remove area, or try Auto (AI)."
                : "Almost everything was removed. Lower the tolerance, or turn off Remove this colour everywhere."}
            </p>
          )}
        </section>

        <aside
          aria-label="Settings"
          style={stagger(1)}
          className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card"
        >
          <Section
            title="How to find the background"
            hint="Auto is best for photos. Plain background is best for logos and screenshots on one colour."
          >
            <Segmented
              label="How to find the background"
              value={mode}
              options={[
                { value: "auto", label: "Auto (AI)" },
                { value: "plain", label: "Plain background" },
              ]}
              onChange={(m) => {
                setMode(m);
                setTool(m === "plain" ? "area" : "erase");
                endHover();
              }}
            />
          </Section>

          <Section
            title="What to keep"
            hint={keepBg ? "The subject is cut out and leaves a see-through hole." : "The background is removed and the subject stays."}
          >
            <Segmented
              label="What to keep"
              value={keepBg ? "background" : "subject"}
              options={[
                { value: "subject", label: "Subject" },
                { value: "background", label: "Background" },
              ]}
              onChange={(v) => setKeepBg(v === "background")}
            />
          </Section>

          {mode === "auto" ? (
            <>
              {things && reading && src && (
                <Section
                  title={`Things in your picture (${things.length})`}
                  hint={things.length ? undefined : "Nothing stood out clearly. Click things in the picture instead."}
                >
                  {things.length > 0 && (
                    <ThingList
                      things={things}
                      kept={kept}
                      image={src.canvas}
                      fit={reading.fit}
                      onSet={(i, keep) => applyMask(things[i].mask, keep)}
                      onHover={setListHover}
                    />
                  )}
                </Section>
              )}
              <Section
                title="Touch up"
                hint="Pick Select to keep or remove whole things with a click. Use Erase and Restore to paint over the small bits."
              />
            </>
          ) : (
            <>
              {src && !src.plain && (
                <div className="mx-5 mt-4 rounded-lg bg-accent p-3 text-sm text-accent-foreground">
                  This image&apos;s edges have many colours, so Plain background may not remove it.{" "}
                  <button
                    type="button"
                    className="font-semibold underline underline-offset-2"
                    onClick={() => (setMode("auto"), setTool("erase"))}
                  >
                    Use Auto (AI) instead
                  </button>
                </div>
              )}
              <Section title="Background found">
                {src && (
                  <div className="flex items-center gap-3">
                    <span className="size-9 rounded-lg border border-border" style={{ background: rgbToHex(src.bg) }} />
                    <span className="font-mono text-sm">{rgbToHex(src.bg).toUpperCase()}</span>
                    <span className="text-xs text-muted-foreground">from the edges of the image</span>
                  </div>
                )}
              </Section>
              <Section title="Tolerance" hint="How different a colour can be and still count as background.">
                <div className="flex items-center gap-3">
                  <Slider aria-label="Tolerance" min={1} max={60} step={1} value={[tolerance]} onValueChange={([v]) => setTolerance(v)} />
                  <span className="w-10 rounded-md bg-muted px-2 py-0.5 text-center font-mono text-xs tabular-nums">{tolerance}</span>
                </div>
              </Section>
              <Section title="Edge softness" hint="Smooths the outline so it doesn't look cut with scissors.">
                <div className="flex items-center gap-3">
                  <Slider
                    aria-label="Edge softness"
                    min={0}
                    max={100}
                    step={1}
                    value={[softness]}
                    onValueChange={([v]) => setSoftness(v)}
                  />
                  <span className="w-10 rounded-md bg-muted px-2 py-0.5 text-center font-mono text-xs tabular-nums">{softness}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex flex-col gap-0.5">
                    <Label htmlFor="everywhere">Remove this colour everywhere</Label>
                    <span className="text-xs text-muted-foreground">Also clears holes, like the inside of the letter O</span>
                  </span>
                  <Switch id="everywhere" checked={global} onCheckedChange={setGlobal} />
                </div>
              </Section>
            </>
          )}

          <Section title="New background">
            <Segmented
              label="New background"
              value={fill}
              options={[
                { value: "none", label: "Transparent" },
                { value: "white", label: "White" },
                { value: "colour", label: "Colour" },
              ]}
              onChange={setFill}
            />
            {fill === "colour" && (
              <div className="flex items-center gap-3">
                <ColourField label="Background colour" value={colour} onChange={setColour} />
              </div>
            )}
          </Section>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button size="lg" disabled={!ready || busy} onClick={async () => downloadBlob(await make(), name)}>
              <Download /> Download PNG
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setTolerance(14);
                setSoftness(25);
                setGlobal(false);
                setKeepBg(false);
                setHist(EMPTY);
              }}
            >
              <RotateCcw /> Start over
            </Button>
            <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {mode === "auto"
                ? `The AI runs on your device. It downloads once from localtab.cc (${mb(AI_TOTAL)} MB, and ${mb(SAM_TOTAL)} MB more the first time you use Select). Your photo is never uploaded.`
                : "Your image is never uploaded. Everything happens in this tab."}
            </p>
          </div>
        </aside>
      </div>
      {ready && !busy && <ContinueWith slugs={["compress-image", "icon-refactor", "social-media-sizes"]} make={make} />}
    </div>
  );
}
