"use client";

import { Copy, Download, Eraser, FlipHorizontal2, Grid3x3, PaintBucket, Pencil, Pipette, Redo2, Shapes, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ColourButton } from "@/components/ui/colour-picker";
import { Segmented } from "@/components/ui/segmented";
import { canvasToBlob } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { stagger } from "@/lib/motion";
import { blank, fill, isValidGrid, line, paint, resample, toRgba, type Cell, type Grid } from "@/lib/pixel/editor";
import { PALETTES, TEMPLATES, templatePixels } from "@/lib/pixel/templates";
import { setHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";

type Tool = "pencil" | "eraser" | "fill" | "picker";
const DRAFT_KEY = "purpletab:pixel-draft";
const START: Grid = { n: 16, px: templatePixels(TEMPLATES[0]) };

const TOOLS: { id: Tool; label: string; key: string; icon: typeof Pencil }[] = [
  { id: "pencil", label: "Pencil", key: "B", icon: Pencil },
  { id: "eraser", label: "Eraser", key: "E", icon: Eraser },
  { id: "fill", label: "Fill", key: "G", icon: PaintBucket },
  { id: "picker", label: "Pick a colour from the canvas", key: "I", icon: Pipette },
];

function drawBoard(c: HTMLCanvasElement, g: Grid, o: { grid: boolean; mirror: boolean; hover: { x: number; y: number } | null; tool: Tool }) {
  const dpr = window.devicePixelRatio || 1;
  const W = Math.max(1, Math.round(c.getBoundingClientRect().width * dpr));
  if (c.width !== W) {
    c.width = W;
    c.height = W;
  }
  const x = c.getContext("2d")!;
  const cell = W / g.n;
  x.clearRect(0, 0, W, W);
  for (let r = 0; r < g.n; r++) {
    const y0 = Math.round(r * cell);
    const y1 = Math.round((r + 1) * cell);
    for (let q = 0; q < g.n; q++) {
      const x0 = Math.round(q * cell);
      const x1 = Math.round((q + 1) * cell);
      const col = g.px[r * g.n + q];
      if (col) {
        x.fillStyle = col;
        x.fillRect(x0, y0, x1 - x0, y1 - y0);
      } else {
        const hx = Math.round((x0 + x1) / 2);
        const hy = Math.round((y0 + y1) / 2);
        x.fillStyle = "#1b1729";
        x.fillRect(x0, y0, x1 - x0, y1 - y0);
        x.fillStyle = "#252038";
        x.fillRect(x0, y0, hx - x0, hy - y0);
        x.fillRect(hx, hy, x1 - hx, y1 - hy);
      }
    }
  }
  if (o.grid) {
    x.lineWidth = 1;
    for (let i = 1; i < g.n; i++) {
      const p = Math.round(i * cell) + 0.5;
      x.strokeStyle = i % 8 === 0 ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.09)";
      x.beginPath();
      x.moveTo(p, 0);
      x.lineTo(p, W);
      x.moveTo(0, p);
      x.lineTo(W, p);
      x.stroke();
    }
  }
  if (o.mirror) {
    x.save();
    x.strokeStyle = "rgba(196,181,253,0.9)";
    x.setLineDash([6 * dpr, 6 * dpr]);
    x.lineWidth = 2 * dpr;
    x.beginPath();
    x.moveTo(W / 2, 0);
    x.lineTo(W / 2, W);
    x.stroke();
    x.restore();
  }
  if (o.hover) {
    const cells = [o.hover];
    if (o.mirror && o.tool !== "picker") cells.push({ x: g.n - 1 - o.hover.x, y: o.hover.y });
    x.lineWidth = 2 * dpr;
    x.strokeStyle = "#ffffff";
    for (const h of cells) {
      const x0 = Math.round(h.x * cell);
      const y0 = Math.round(h.y * cell);
      const s = Math.round((h.x + 1) * cell) - x0;
      x.strokeRect(x0 + dpr, y0 + dpr, s - 2 * dpr, s - 2 * dpr);
    }
  }
}

function paintSmall(c: HTMLCanvasElement | null, px: Cell[], n: number) {
  if (!c) return;
  c.width = n;
  c.height = n;
  c.getContext("2d")!.putImageData(new ImageData(toRgba(px, n) as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0);
}

async function renderPng(g: Grid, size: number, round: boolean): Promise<Blob> {
  const src = document.createElement("canvas");
  paintSmall(src, g.px, g.n);
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const x = c.getContext("2d")!;
  x.imageSmoothingEnabled = false;
  if (round) {
    x.beginPath();
    x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    x.clip();
  }
  x.drawImage(src, 0, 0, size, size);
  return canvasToBlob(c, "image/png");
}

function Panel({ title, children, index }: { title: string; children: ReactNode; index: number }) {
  return (
    <section style={stagger(index)} className="motion-enter flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Swatch({ colour, active, onPick }: { colour: string; active: boolean; onPick: (c: string) => void }) {
  return (
    <button
      type="button"
      aria-label={`Colour ${colour.toUpperCase()}`}
      aria-pressed={active}
      title={colour.toUpperCase()}
      onClick={() => onPick(colour)}
      style={{ background: colour }}
      className={cn(
        "aspect-square w-full rounded-md border border-white/10 transition-transform duration-150 ease-smooth hover:-translate-y-0.5 hover:scale-105",
        active && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
      )}
    />
  );
}

export function PixelMaker() {
  const router = useRouter();
  const [grid, setGrid] = useState<Grid>(START);
  const [tool, setTool] = useState<Tool>("pencil");
  const [mirror, setMirror] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [colour, setColour] = useState("#8b5cf6");
  const [palette, setPalette] = useState("Violet");
  const [recent, setRecent] = useState<string[]>([]);
  const [template, setTemplate] = useState<string | null>("cat");
  const [size, setSize] = useState<"512" | "1024">("512");
  const [shape, setShape] = useState<"square" | "round">("square");
  const [status, setStatus] = useState("Tip: turn on Mirror, then draw one half of the face.");
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [history, setHistory] = useState({ undo: 0, redo: 0 });

  const board = useRef<HTMLCanvasElement>(null);
  const previews = useRef<(HTMLCanvasElement | null)[]>([]);
  const undoStack = useRef<Grid[]>([]);
  const redoStack = useRef<Grid[]>([]);
  const stroke = useRef<{ px: Cell[]; last: { x: number; y: number }; changed: boolean } | null>(null);
  const loaded = useRef(false);
  // Latest values for keyboard shortcuts and undo, without re-creating handlers.
  const latest = useRef({ grid, mirror });
  useEffect(() => {
    latest.current = { grid, mirror };
  }, [grid, mirror]);

  // Restore the saved draft once, after the first render (the server renders the starter cat).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (isValidGrid(saved?.grid)) {
        setGrid(saved.grid);
        setTemplate(null);
        if (Array.isArray(saved.recent)) setRecent(saved.recent.filter((c: unknown) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 10));
      }
    } catch {
      /* no draft */
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ grid, recent }));
    } catch {
      /* storage blocked: drafts are a convenience */
    }
  }, [grid, recent]);

  const redraw = useCallback(() => {
    if (board.current) drawBoard(board.current, grid, { grid: showGrid, mirror, hover, tool });
    previews.current.forEach((c) => paintSmall(c, grid.px, grid.n));
  }, [grid, showGrid, mirror, hover, tool]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  useEffect(() => {
    const c = board.current;
    if (!c) return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(c);
    return () => ro.disconnect();
  }, [redraw]);

  const syncHistory = () => setHistory({ undo: undoStack.current.length, redo: redoStack.current.length });
  const remember = (g: Grid) => {
    undoStack.current.push(g);
    if (undoStack.current.length > 100) undoStack.current.shift();
    redoStack.current = [];
    syncHistory();
  };
  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(latest.current.grid);
    setGrid(prev);
    setHistory({ undo: undoStack.current.length, redo: redoStack.current.length });
  }, []);
  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(latest.current.grid);
    setGrid(next);
    setHistory({ undo: undoStack.current.length, redo: redoStack.current.length });
  }, []);

  const pickColour = (c: string) => {
    setColour(c.toLowerCase());
    if (tool === "eraser" || tool === "picker") setTool("pencil");
  };

  const cellAt = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * grid.n);
    const y = Math.floor(((e.clientY - r.top) / r.height) * grid.n);
    return x >= 0 && y >= 0 && x < grid.n && y < grid.n ? { x, y } : null;
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = cellAt(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "picker") {
      const c = grid.px[p.y * grid.n + p.x];
      if (c) {
        setColour(c);
        setTool("pencil");
        setStatus(`Picked ${c.toUpperCase()}. Back to the pencil.`);
      } else setStatus("That pixel is empty. Pick a coloured one.");
      return;
    }
    remember(grid);
    const c = tool === "eraser" ? null : colour;
    const px = tool === "fill" ? fill(grid.px, grid.n, p.x, p.y, c, mirror) : paint(grid.px, grid.n, p.x, p.y, c, mirror);
    stroke.current = { px, last: p, changed: true };
    setGrid({ n: grid.n, px });
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = cellAt(e);
    setHover(p);
    const s = stroke.current;
    if (!s || !p || tool === "fill" || tool === "picker") return;
    const c = tool === "eraser" ? null : colour;
    let px = s.px;
    for (const q of line(s.last, p)) px = paint(px, grid.n, q.x, q.y, c, mirror);
    stroke.current = { px, last: p, changed: true };
    setGrid({ n: grid.n, px });
  };

  const onUp = () => {
    const s = stroke.current;
    stroke.current = null;
    if (!s) return;
    setTemplate(null);
    if (tool !== "eraser") setRecent((r) => [colour, ...r.filter((x) => x !== colour)].slice(0, 10));
  };

  const setCanvasSize = (n: number) => {
    if (n === grid.n) return;
    remember(grid);
    setGrid({ n, px: resample(grid.px, grid.n, n) });
    setStatus(n === 32 ? "32 × 32: every pixel was split into four, so you can add finer detail." : "16 × 16: bolder, chunkier pixels.");
  };

  const loadTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    remember(grid);
    const px = templatePixels(t);
    setGrid({ n: grid.n, px: grid.n === 16 ? px : resample(px, 16, grid.n) });
    setTemplate(id);
    setStatus(`Loaded ${t.name}. Undo brings your drawing back.`);
    if (window.matchMedia("(max-width: 1023px)").matches) board.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const clear = () => {
    remember(grid);
    setGrid({ n: grid.n, px: blank(grid.n) });
    setTemplate(null);
    setStatus("Canvas cleared. Undo brings it back.");
  };

  const toggleMirror = useCallback(() => {
    const on = !latest.current.mirror;
    setMirror(on);
    setStatus(on ? "Mirror on: draw on one side and the other side copies it." : "Mirror off.");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === "b") setTool("pencil");
      else if (k === "e") setTool("eraser");
      else if (k === "g") setTool("fill");
      else if (k === "i") setTool("picker");
      else if (k === "m") toggleMirror();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, toggleMirror]);

  const round = shape === "round";
  const fileName = `pixel-profile-${size}${round ? "-round" : ""}.png`;

  const download = async () => {
    downloadBlob(await renderPng(grid, Number(size), round), fileName);
    setStatus(`Saved ${fileName}.`);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": renderPng(grid, Number(size), round) })]);
      setStatus("Copied. Paste it straight into a chat or an app.");
    } catch {
      setStatus("This browser doesn't allow copying images. Use Download instead.");
    }
  };

  const toIconRefactor = async () => {
    const blob = await renderPng(grid, 1024, false);
    setHandoff([new File([blob], "pixel-profile.png", { type: "image/png", lastModified: Date.now() })]);
    router.push("/icon-refactor");
  };

  const toolButton = (id: Tool, label: string, key: string, Icon: typeof Pencil) => (
    <button
      key={id}
      type="button"
      aria-pressed={tool === id}
      aria-label={label}
      title={`${label} (${key})`}
      onClick={() => setTool(id)}
      className={cn(
        "relative grid size-11 place-items-center rounded-lg text-muted-foreground transition-[background-color,color,transform,box-shadow] duration-150 ease-smooth hover:bg-muted hover:text-foreground active:scale-95",
        tool === id && "bg-primary text-primary-foreground shadow-[0_0_16px_var(--glow)] hover:bg-primary hover:text-primary-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
      <kbd className="absolute bottom-0.5 right-1 font-sans text-[9px] opacity-70">{key}</kbd>
    </button>
  );

  return (
    <div className="flex flex-col gap-10">
      <div className="grid items-start gap-5 lg:grid-cols-[64px_minmax(0,1fr)_320px]">
        <div
          role="toolbar"
          aria-label="Drawing tools"
          className="motion-enter flex flex-wrap justify-center gap-1.5 rounded-2xl border border-border bg-card p-2 lg:sticky lg:top-20 lg:flex-col lg:flex-nowrap"
        >
          {TOOLS.map((t) => toolButton(t.id, t.label, t.key, t.icon))}
          <span aria-hidden="true" className="mx-1 w-px self-stretch bg-border lg:mx-0 lg:my-1 lg:h-px lg:w-auto" />
          <button
            type="button"
            aria-pressed={mirror}
            aria-label="Mirror drawing"
            title="Mirror: draw one side, the other copies (M)"
            onClick={toggleMirror}
            className={cn(
              "relative grid size-11 place-items-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ease-smooth hover:bg-muted hover:text-foreground active:scale-95",
              mirror && "bg-primary text-primary-foreground shadow-[0_0_16px_var(--glow)] hover:bg-primary hover:text-primary-foreground",
            )}
          >
            <FlipHorizontal2 aria-hidden="true" className="size-5" />
            <kbd className="absolute bottom-0.5 right-1 font-sans text-[9px] opacity-70">M</kbd>
          </button>
        </div>

        <div style={stagger(1)} className="motion-enter flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Canvas size"
              className="w-auto shrink-0 [&>button]:whitespace-nowrap [&>button]:px-3"
              value={String(grid.n)}
              options={[
                { value: "16", label: "16 × 16" },
                { value: "32", label: "32 × 32" },
              ]}
              onChange={(v) => setCanvasSize(Number(v))}
            />
            <Button variant="outline" size="sm" aria-pressed={showGrid} onClick={() => setShowGrid((g) => !g)}>
              <Grid3x3 /> Grid
            </Button>
            <span className="flex-1" />
            <Button variant="outline" size="sm" onClick={undo} disabled={!history.undo} title="Undo (Ctrl+Z)">
              <Undo2 /> Undo
            </Button>
            <Button variant="outline" size="sm" onClick={redo} disabled={!history.redo} title="Redo (Ctrl+Y)">
              <Redo2 /> Redo
            </Button>
            <Button variant="outline" size="sm" onClick={clear}>
              <Trash2 /> Clear
            </Button>
          </div>
          <div className="mx-auto aspect-square w-full max-w-[600px] overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--primary)_30%,var(--border))] shadow-[0_30px_80px_-30px_var(--glow)]">
            <canvas
              ref={board}
              aria-label={`Pixel canvas, ${grid.n} by ${grid.n}. Click or drag to colour pixels.`}
              className={cn("block size-full touch-none", tool === "picker" ? "cursor-copy" : "cursor-crosshair")}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onPointerLeave={() => setHover(null)}
            />
          </div>
          <p role="status" aria-live="polite" className="min-h-5 text-center text-sm text-muted-foreground">
            {status}
          </p>
        </div>

        <aside aria-label="Colours and saving" className="flex min-w-0 flex-col gap-4 sm:grid sm:grid-cols-2 lg:flex">
          <Panel title="Colour" index={2}>
            <div className="flex items-center gap-3">
              <span className="size-11 shrink-0 rounded-lg border border-border shadow-[inset_0_0_0_3px_rgba(0,0,0,0.25)]" style={{ background: colour }} />
              <span className="flex min-w-0 flex-col">
                <span className="font-mono text-sm font-semibold tabular-nums">{colour.toUpperCase()}</span>
                <span className="text-xs text-muted-foreground">Current colour</span>
              </span>
              <ColourButton label="Custom colour" value={colour} onChange={pickColour} className="ml-auto inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-card px-3 text-[13px] font-medium hover:bg-muted">
                Custom
              </ColourButton>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-muted-foreground">Recently used</span>
              {recent.length ? (
                <div className="grid grid-cols-10 gap-1.5">
                  {recent.map((c) => (
                    <Swatch key={c} colour={c} active={c === colour} onPick={pickColour} />
                  ))}
                </div>
              ) : (
                <span className="text-xs text-muted-foreground/80">Colours you use appear here.</span>
              )}
            </div>
          </Panel>

          <Panel title="Palette" index={3}>
            <div role="group" aria-label="Palettes" className="flex flex-wrap gap-1.5">
              {Object.keys(PALETTES).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={palette === name}
                  onClick={() => setPalette(name)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    palette === name ? "border-primary bg-accent text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {PALETTES[palette].map((c) => (
                <Swatch key={c} colour={c} active={c === colour} onPick={pickColour} />
              ))}
            </div>
          </Panel>

          <Panel title="How it looks" index={4}>
            <div className="flex items-end gap-4">
              {[
                { s: 88, label: "Profile", round: true },
                { s: 48, label: "Chat", round: true },
                { s: 28, label: "Comment", round: true },
                { s: 48, label: "Square", round: false },
              ].map((p, i) => (
                <span key={p.label} className="flex flex-col items-center gap-1.5 text-xs text-muted-foreground">
                  <canvas
                    ref={(el) => {
                      previews.current[i] = el;
                    }}
                    aria-hidden="true"
                    style={{ width: p.s, height: p.s, imageRendering: "pixelated" }}
                    className={cn("border border-border bg-muted", p.round ? "rounded-full" : "rounded-md")}
                  />
                  {p.label}
                </span>
              ))}
            </div>
          </Panel>

          <Panel title="Save" index={5}>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
              <span>Size</span>
              <Segmented
                label="Download size"
                value={size}
                options={[
                  { value: "512", label: "512 px" },
                  { value: "1024", label: "1024 px" },
                ]}
                onChange={setSize}
              />
              <span>Shape</span>
              <Segmented
                label="Download shape"
                value={shape}
                options={[
                  { value: "square", label: "Square" },
                  { value: "round", label: "Round" },
                ]}
                onChange={setShape}
              />
            </div>
            <Button onClick={download}>
              <Download /> Download PNG
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={copy}>
                <Copy /> Copy image
              </Button>
              <Button variant="outline" size="sm" onClick={toIconRefactor}>
                <Shapes /> Make app icons
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Every pixel stays a sharp square at any size.</p>
          </Panel>
        </aside>
      </div>

      <section aria-labelledby="starters-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="starters-heading" className="text-xl font-semibold">
            Start from a cute profile
          </h2>
          <p className="text-sm text-muted-foreground">Ten characters drawn for LocalTab. Pick one, then recolour it or draw over it.</p>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3">
          {TEMPLATES.map((t, i) => (
            <li key={t.id} style={stagger(i)} className="motion-pop">
              <button
                type="button"
                aria-pressed={template === t.id}
                onClick={() => loadTemplate(t.id)}
                className={cn(
                  "group flex w-full flex-col items-center gap-2 rounded-xl border bg-card px-3 pb-2.5 pt-3 text-sm font-medium transition-[transform,border-color,box-shadow] duration-200 ease-smooth hover:-translate-y-0.5 hover:border-primary hover:shadow-[0_14px_34px_-16px_var(--glow)]",
                  template === t.id ? "border-primary bg-accent" : "border-border",
                )}
              >
                <canvas
                  ref={(el) => paintSmall(el, templatePixels(t), 16)}
                  aria-hidden="true"
                  style={{ imageRendering: "pixelated" }}
                  className="aspect-square w-full max-w-20 rounded-full transition-transform duration-300 ease-smooth group-hover:-rotate-3 group-hover:scale-105"
                />
                {t.name}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
