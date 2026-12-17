"use client";

import { Copy, EyeOff, Grid3x3, Hash, Highlighter, MousePointer2, MoveUpRight, Redo2, Square, Trash2, Type, Undo2, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Field, Toggle } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { COLOUR_NAMES, COLOURS, kOf, type Mark, type Marks, marksSvg, moveMark, nextNumber, norm, notesText, numbersOf, removeMark, stripHeight, type Tool, type Width } from "@/lib/annot/annot";
import { canvasMeasure, paintBase, type Picture } from "@/lib/annot/paint";
import { cn } from "@/lib/utils";

const TOOLS: [Tool, string, LucideIcon, string][] = [
  ["select", "Select", MousePointer2, "v"],
  ["arrow", "Arrow", MoveUpRight, "a"],
  ["box", "Box", Square, "b"],
  ["num", "Number", Hash, "n"],
  ["text", "Text", Type, "t"],
  ["hl", "Highlight", Highlighter, "h"],
  ["hide", "Hide", EyeOff, "d"],
  ["blur", "Blur", Grid3x3, "u"],
];

/** A textarea that grows with its text. */
function NoteBox({ n, value, onChange, onFocus, focus }: { n: number; value: string; onChange: (v: string) => void; onFocus: () => void; focus: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const t = ref.current;
    if (!t || !t.offsetParent) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight + 2}px`;
  };
  useEffect(fit, [value]);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  useEffect(() => {
    const ro = new ResizeObserver(fit);
    if (ref.current) ro.observe(ref.current.parentElement!);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea
      ref={ref}
      rows={2}
      value={value}
      aria-label={`Note ${n}`}
      placeholder="What's this about?"
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      className="min-w-0 flex-1 resize-none overflow-hidden rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    />
  );
}

type Drag = { mode: "new" | "move" | "handle"; i: number; at: { x: number; y: number }; start: Mark; handle?: string };

/**
 * The screenshot editor: a toolbar, the picture with its marks, and the numbered notes. The marks are
 * data (see lib/annot); this draws them and turns pointer moves into changes. Used on its own page and
 * in the docs builder.
 */
export function AnnotEditor({
  img,
  value,
  onChange,
  actions,
  keys = true,
}: {
  img: Picture;
  value: Marks;
  onChange: (m: Marks) => void;
  /** Buttons under the picture (download, open another). */
  actions?: ReactNode;
  /** Listen for shortcuts on the whole page. */
  keys?: boolean;
}) {
  const [tool, setTool] = useState<Tool>("select");
  const [colour, setColour] = useState(COLOURS[0]);
  const [width, setWidth] = useState<Width>("mid");
  const [picked, setPicked] = useState(-1);
  const [zoom, setZoom] = useState<"fit" | "100">("fit");
  const [focusNote, setFocusNote] = useState(0);
  const [msg, setMsg] = useState("");
  const past = useRef<Marks[]>([]);
  const future = useRef<Marks[]>([]);
  const drag = useRef<Drag | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const live = useRef(value);
  live.current = value;

  const bh = stripHeight(value);
  const H = value.H + bh;

  // The pixels only change with hide, blur and the notes strip; arrows and boxes are drawn on top.
  const baseKey = useMemo(
    () => JSON.stringify([value.W, value.H, value.burn, value.shapes.filter((s) => s.t === "blur" || s.t === "hide"), value.burn ? [numbersOf(value).map((s) => [s.n, s.c]), value.notes] : 0]),
    [value],
  );
  useEffect(() => {
    if (cv.current) paintBase(cv.current, img, live.current);
  }, [img, baseKey]);

  const snap = () => {
    past.current.push(live.current);
    if (past.current.length > 100) past.current.shift();
    future.current = [];
  };
  const commit = (m: Marks, withSnap = true) => {
    if (withSnap) snap();
    onChange(m);
  };
  const undo = useCallback(() => {
    const m = past.current.pop();
    if (!m) return setMsg("Nothing to undo.");
    future.current.push(live.current);
    setPicked(-1);
    onChange(m);
  }, [onChange]);
  const redo = useCallback(() => {
    const m = future.current.pop();
    if (!m) return setMsg("Nothing to redo.");
    past.current.push(live.current);
    setPicked(-1);
    onChange(m);
  }, [onChange]);
  const removePicked = useCallback(() => {
    if (picked < 0) return setMsg("Pick a mark first: choose Select, then click it.");
    snap();
    setPicked(-1);
    onChange(removeMark(live.current, picked));
  }, [picked, onChange]);

  const at = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) * value.W) / r.width), y: Math.round(((e.clientY - r.top) * H) / r.height) };
  };
  const setShape = (i: number, s: Mark) => onChange({ ...live.current, shapes: live.current.shapes.map((x, j) => (j === i ? s : x)) });

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button > 0) return;
    setMsg("");
    const p = at(e);
    const target = e.target as Element;
    const hd = target.closest("[data-handle]");
    const g = target.closest("[data-mark]");
    if (tool === "select") {
      if (hd && picked >= 0) {
        snap();
        drag.current = { mode: "handle", i: picked, at: p, start: value.shapes[picked], handle: hd.getAttribute("data-handle")! };
        svg.current!.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      if (g) {
        const i = Number(g.getAttribute("data-mark"));
        setPicked(i);
        snap();
        drag.current = { mode: "move", i, at: p, start: value.shapes[i] };
        if (e.pointerType !== "touch") svg.current!.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      setPicked(-1);
      return;
    }
    e.preventDefault();
    if (tool === "num") {
      const n = nextNumber(value);
      commit({ ...value, shapes: [...value.shapes, { t: "num", x: p.x, y: p.y, n, c: colour }] });
      setPicked(value.shapes.length);
      setFocusNote(n);
      return;
    }
    if (tool === "text") {
      commit({ ...value, shapes: [...value.shapes, { t: "text", x: p.x, y: p.y, text: "Label", c: colour }] });
      setPicked(value.shapes.length);
      requestAnimationFrame(() => {
        textRef.current?.focus();
        textRef.current?.select();
      });
      return;
    }
    const s: Mark = tool === "arrow" ? { t: "arrow", x1: p.x, y1: p.y, x2: p.x, y2: p.y, c: colour, s: width } : { t: tool, x: p.x, y: p.y, w: 0, h: 0, c: tool === "hide" ? "#111111" : colour, s: width };
    commit({ ...value, shapes: [...value.shapes, s] });
    setPicked(value.shapes.length);
    drag.current = { mode: "new", i: value.shapes.length, at: p, start: s };
    svg.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    const s = d.start;
    if (d.mode === "move") setShape(d.i, moveMark(s, p.x - d.at.x, p.y - d.at.y));
    else if (s.t === "arrow") setShape(d.i, d.mode === "handle" && d.handle === "1" ? { ...s, x1: p.x, y1: p.y } : { ...s, x2: p.x, y2: p.y });
    else if (s.t !== "num" && s.t !== "text") {
      const r = d.mode === "handle" ? norm(s) : s;
      setShape(d.i, { ...r, w: p.x - r.x, h: p.y - r.y });
    }
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const s = live.current.shapes[d.i];
    if (!s) return;
    const k = kOf(value);
    if (d.mode === "new") {
      // A click without dragging still makes a mark of a useful size.
      if (s.t === "arrow") {
        if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) < 12 * k) return setShape(d.i, { ...s, x2: s.x1 + 130 * k, y2: s.y1 + 70 * k });
      } else if (s.t !== "num" && s.t !== "text") {
        if (Math.abs(s.w) < 10 * k || Math.abs(s.h) < 10 * k) return setShape(d.i, { ...s, w: 180 * k, h: 90 * k });
        return setShape(d.i, norm(s));
      }
    } else if (s.t !== "arrow" && s.t !== "num" && s.t !== "text") setShape(d.i, norm(s));
    else if (d.mode === "move" && JSON.stringify(s) === JSON.stringify(d.start)) past.current.pop();
  };

  // Shortcuts: Delete, undo and redo, nudging with the arrow keys, and a letter for each tool.
  useEffect(() => {
    if (!keys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === "Delete" || e.key === "Backspace") && picked >= 0) {
        e.preventDefault();
        removePicked();
        return;
      }
      if (picked >= 0 && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const s = live.current.shapes[picked];
        if (s) onChange({ ...live.current, shapes: live.current.shapes.map((x, j) => (j === picked ? moveMark(s, dx, dy) : x)) });
        return;
      }
      if (e.key === "Escape") return setPicked(-1);
      const tt = TOOLS.find((x) => x[3] === e.key.toLowerCase());
      if (tt) {
        setTool(tt[0]);
        if (tt[0] !== "select") setPicked(-1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [keys, picked, undo, redo, removePicked, onChange]);

  const pickedShape = value.shapes[picked];
  const list = numbersOf(value);
  const overlay = useMemo(() => marksSvg(value, canvasMeasure, true, picked), [value, picked]);

  const setColourAll = (c: string) => {
    setColour(c);
    if (pickedShape && "c" in pickedShape && pickedShape.t !== "hide") commit({ ...value, shapes: value.shapes.map((s, j) => (j === picked ? { ...s, c } : s)) });
  };
  const setWidthAll = (w: Width) => {
    setWidth(w);
    if (pickedShape && "s" in pickedShape) commit({ ...value, shapes: value.shapes.map((s, j) => (j === picked ? ({ ...s, s: w } as Mark) : s)) });
  };

  return (
    <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Tool" className="flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1">
            {TOOLS.map(([v, label, Icon, key]) => (
              <button
                key={v}
                type="button"
                aria-pressed={tool === v}
                title={`${label} (${key.toUpperCase()})`}
                onClick={() => (setTool(v), v !== "select" && setPicked(-1))}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition",
                  tool === v ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border),0_4px_14px_-6px_var(--glow)]" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Colour" className="flex items-center gap-1.5">
            {COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={colour === c}
                aria-label={COLOUR_NAMES[c]}
                title={COLOUR_NAMES[c]}
                onClick={() => setColourAll(c)}
                className={cn("size-7 rounded-full border border-black/15 transition", colour === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : "hover:scale-110")}
                style={{ background: c }}
              />
            ))}
          </div>
          <Segmented<Width>
            label="Line"
            className="w-auto [&>button]:px-3"
            value={width}
            options={[
              { value: "thin", label: "Thin" },
              { value: "mid", label: "Medium" },
              { value: "thick", label: "Thick" },
            ]}
            onChange={setWidthAll}
          />
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="sm" className="w-9 px-0" aria-label="Undo" title="Undo (Ctrl+Z)" onClick={undo}>
              <Undo2 aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="sm" className="w-9 px-0" aria-label="Redo" title="Redo (Ctrl+Y)" onClick={redo}>
              <Redo2 aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="sm" className="w-9 px-0" aria-label="Delete the picked mark" title="Delete" disabled={picked < 0} onClick={removePicked}>
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="overflow-auto rounded-xl border border-border bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:16px_16px]">
          <div className="relative mx-auto" style={{ width: zoom === "fit" ? "100%" : value.W / (typeof devicePixelRatio === "number" ? devicePixelRatio : 1), aspectRatio: `${value.W} / ${H}` }}>
            <canvas ref={cv} className="absolute inset-0 size-full" aria-hidden="true" />
            <svg
              ref={svg}
              role="img"
              aria-label={`Screenshot with ${value.shapes.length} ${value.shapes.length === 1 ? "mark" : "marks"}`}
              viewBox={`0 0 ${value.W} ${H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 size-full select-none"
              style={{ touchAction: tool === "select" ? "pan-x pan-y pinch-zoom" : "none", cursor: tool === "select" ? "default" : "crosshair" }}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              dangerouslySetInnerHTML={{ __html: overlay }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-muted-foreground">
            {value.W.toLocaleString("en")} × {H.toLocaleString("en")} pixels{bh ? " with the notes" : ""} · saved at this size
          </p>
          <Segmented
            label="Zoom"
            className="w-auto [&>button]:px-3"
            value={zoom}
            options={[
              { value: "fit", label: "Fit" },
              { value: "100", label: "100%" },
            ]}
            onChange={setZoom}
          />
        </div>
        {msg && (
          <p role="status" className="text-sm text-muted-foreground">
            {msg}
          </p>
        )}
        {actions}
      </div>

      <aside aria-label="Numbered notes" className="flex min-w-0 flex-col gap-4">
        <div>
          <h2 className="text-base font-semibold">Numbered notes</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Put a number on a spot, then say what it&apos;s about. The notes stay as text, so you can paste them into a report.</p>
        </div>
        {list.length ? (
          <ol className="flex flex-col gap-2">
            {list.map((s) => (
              <li key={s.n} className="flex items-start gap-2">
                <span className="mt-1.5 grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold" style={{ background: s.c, color: s.c === "#ffffff" ? "#111" : "#fff", boxShadow: s.c === "#ffffff" ? "inset 0 0 0 1px #0002" : undefined }}>
                  {s.n}
                </span>
                <NoteBox
                  n={s.n}
                  value={value.notes[s.n] ?? ""}
                  focus={focusNote === s.n}
                  onFocus={() => {
                    setFocusNote(0);
                    const i = value.shapes.indexOf(s);
                    if (i !== picked) setPicked(i);
                  }}
                  onChange={(t) => onChange({ ...live.current, notes: { ...live.current.notes, [s.n]: t } })}
                />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">No numbers yet. Pick Number, then click on the picture.</p>
        )}
        <Button variant="outline" size="sm" className="w-fit" disabled={!list.length} onClick={() => navigator.clipboard.writeText(notesText(value)).then(() => setMsg("Notes copied as a numbered list."), () => setMsg("Your browser blocked copying. Select the notes and copy them instead."))}>
          <Copy aria-hidden="true" /> Copy notes
        </Button>
        <Toggle id="an-burn" label="Put the notes on the picture" hint="Adds them as a list under the screenshot, for a picture you send on its own." checked={value.burn} onChange={(burn) => commit({ ...value, burn })} />
        {pickedShape?.t === "text" && (
          <Field id="an-text" label="Words on the picture">
            <Input
              ref={textRef}
              id="an-text"
              value={pickedShape.text}
              autoComplete="off"
              maxLength={200}
              onChange={(e) => setShape(picked, { ...pickedShape, text: e.target.value })}
            />
          </Field>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          To cover an email, a name or a number, use <b className="font-semibold text-foreground">Hide</b>: a solid box, so nothing under it is kept. Blur only makes an area look blurred.
        </p>
      </aside>
    </div>
  );
}
