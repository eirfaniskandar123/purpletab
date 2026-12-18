"use client";

/**
 * A screenshot in the page that you draw on where it is: arrows, boxes, numbers, text, highlight, hide
 * and blur, with the numbered notes typed right under it. The tool in hand comes from the toolbar.
 * Undo belongs to the whole document, so nothing is kept here.
 */
import { ImageIcon, X } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { inkOn, kOf, type Mark, MARK_FONT, type Marks, marksSvg, moveMark, nextNumber, norm, numbersOf, removeMark, type Tool } from "@/lib/annot/annot";
import { canvasMeasure, paintBase } from "@/lib/annot/paint";
import type { Block } from "@/lib/docs/model";
import { getPic } from "@/lib/docs/store";
import { cn } from "@/lib/utils";
import type { WriteApi } from "./DocWrite";

type Shot = Extract<Block, { t: "shot" }>;
type Drag = { mode: "new" | "move" | "handle"; i: number; at: { x: number; y: number }; start: Mark; handle?: string; moved: boolean };

const KEYS: Record<string, Tool> = { v: "select", a: "arrow", b: "box", n: "num", t: "text", h: "hl", d: "hide", u: "blur" };
const TYPE_HERE = "Type here";

export function ShotInline({ b, active, api, caption }: { b: Shot; active: boolean; api: WriteApi; caption: ReactNode }) {
  if (!b.pic || !b.marks) return <EmptyShot b={b} active={active} api={api} caption={caption} />;
  return <Stage b={b} pic={b.pic} marks={b.marks} active={active} api={api} caption={caption} />;
}

/* ---------- before there's a picture ---------- */

function EmptyShot({ b, active, api, caption }: { b: Shot; active: boolean; api: WriteApi; caption: ReactNode }) {
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // A new one is ready for Ctrl+V straight away.
  useEffect(() => {
    if (active) box.current?.focus({ preventScroll: true });
  }, [active]);
  return (
    <figure>
      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label="Empty screenshot: paste, drop or choose a picture"
        className={cn(
          "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground outline-none transition-colors focus:border-foreground/60",
          over && "border-foreground bg-muted",
        )}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || (e.key !== "Backspace" && e.key !== "Delete")) return;
          e.preventDefault();
          api.restructure((bl) => bl.map((x) => (x.id === b.id ? { id: b.id, t: "p", text: [] } : x)), { id: b.id, at: "start" });
        }}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          api.addPictures(Array.from(e.dataTransfer.files), { into: b.id });
        }}
      >
        <ImageIcon className="size-6" aria-hidden="true" />
        <p>
          <b className="font-semibold text-foreground">Paste your screenshot</b> with Ctrl+V, or drop it here
        </p>
        <button type="button" className="mt-1 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-foreground hover:bg-muted" onClick={() => file.current?.click()}>
          Choose a file
        </button>
        <input ref={file} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (api.addPictures(Array.from(e.target.files ?? []), { into: b.id }), (e.target.value = ""))} />
      </div>
      {caption}
    </figure>
  );
}

/* ---------- the picture and its marks ---------- */

function Stage({ b, pic, marks, active, api, caption }: { b: Shot; pic: string; marks: Marks; active: boolean; api: WriteApi; caption: ReactNode }) {
  const { fig, setFig } = api;
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const bmp = useRef<ImageBitmap | null>(null);
  const drag = useRef<Drag | null>(null);
  const live = useRef(marks);
  live.current = marks;
  const picked = active ? fig.mark : -1;
  const tool: Tool = active ? fig.tool : "select";

  // Only hide and blur change the pixels. The picture is opened again for each repaint unless it's being
  // worked on, so a page full of big screenshots doesn't fill the memory.
  const baseKey = useMemo(() => JSON.stringify([marks.W, marks.H, marks.shapes.filter((s) => s.t === "blur" || s.t === "hide")]), [marks]);
  useEffect(() => {
    let gone = false;
    const paint = async () => {
      try {
        if (!bmp.current) {
          const p = await getPic(pic);
          if (!p) throw new Error("gone");
          const x = await createImageBitmap(p.blob);
          if (gone) return x.close();
          bmp.current = x;
        }
        if (cv.current) paintBase(cv.current, bmp.current, { ...live.current, burn: false });
        setReady(true);
        setLost(false);
        if (!active) {
          bmp.current.close();
          bmp.current = null;
        }
      } catch {
        if (!gone) setLost(true);
      }
    };
    void paint();
    return () => {
      gone = true;
    };
  }, [pic, baseKey, active]);
  useEffect(
    () => () => {
      bmp.current?.close();
      bmp.current = null;
    },
    [pic],
  );

  const write = (m: Marks) => {
    live.current = m;
    api.setFigure({ ...b, marks: m });
  };
  const setShape = (i: number, s: Mark) => write({ ...live.current, shapes: live.current.shapes.map((x, j) => (j === i ? s : x)) });
  const remove = (i: number) => {
    api.seal();
    setFig({ mark: -1, typing: false });
    write(removeMark(live.current, i));
    api.seal();
  };

  const at = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) * marks.W) / r.width), y: Math.round(((e.clientY - r.top) * marks.H) / r.height) };
  };

  /** Ends typing on the picture. A label with no words goes away. */
  const endTyping = () => {
    if (!fig.typing) return;
    const s = live.current.shapes[fig.mark];
    if (s?.t === "text" && !s.text.trim()) remove(fig.mark);
    else setFig({ typing: false });
    api.seal();
  };

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button > 0) return;
    const was = active && fig.typing;
    endTyping();
    api.setCur(b.id);
    const p = at(e);
    const target = e.target as Element;
    const hd = target.closest("[data-handle]");
    const g = target.closest("[data-mark]");
    const shapes = live.current.shapes;
    if (hd && picked >= 0 && shapes[picked]) {
      e.preventDefault();
      stage.current?.focus({ preventScroll: true });
      api.hold(true);
      drag.current = { mode: "handle", i: picked, at: p, start: shapes[picked], handle: hd.getAttribute("data-handle")!, moved: false };
      svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "select") {
      stage.current?.focus({ preventScroll: true });
      if (!g) return setFig({ mark: -1 });
      e.preventDefault();
      const i = Number(g.getAttribute("data-mark"));
      // A second click on a label goes into its words.
      if (i === picked && shapes[i]?.t === "text" && !was) return setFig({ typing: true });
      setFig({ mark: i });
      api.hold(true);
      drag.current = { mode: "move", i, at: p, start: shapes[i], moved: false };
      if (e.pointerType !== "touch") svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    e.preventDefault();
    stage.current?.focus({ preventScroll: true });
    api.seal();
    const i = shapes.length;
    if (tool === "num") {
      const n = nextNumber(live.current);
      write({ ...live.current, shapes: [...shapes, { t: "num", x: p.x, y: p.y, n, c: fig.colour }] });
      return setFig({ mark: i, note: n });
    }
    if (tool === "text") {
      write({ ...live.current, shapes: [...shapes, { t: "text", x: p.x, y: p.y, text: "", c: fig.colour }] });
      return setFig({ mark: i, typing: true, tool: "select" });
    }
    const s: Mark = tool === "arrow" ? { t: "arrow", x1: p.x, y1: p.y, x2: p.x, y2: p.y, c: fig.colour, s: fig.width } : { t: tool, x: p.x, y: p.y, w: 0, h: 0, c: tool === "hide" ? "#111111" : fig.colour, s: fig.width };
    api.hold(true);
    write({ ...live.current, shapes: [...shapes, s] });
    setFig({ mark: i });
    drag.current = { mode: "new", i, at: p, start: s, moved: false };
    svg.current!.setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    if (!d.moved && Math.hypot(p.x - d.at.x, p.y - d.at.y) < 3) return;
    d.moved = true;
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
    const k = kOf(marks);
    if (s && d.mode === "new") {
      // A click without dragging still makes a mark of a useful size.
      if (s.t === "arrow") {
        if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) < 12 * k) setShape(d.i, { ...s, x2: s.x1 + 130 * k, y2: s.y1 + 70 * k });
      } else if (s.t !== "num" && s.t !== "text") setShape(d.i, Math.abs(s.w) < 10 * k || Math.abs(s.h) < 10 * k ? { ...norm(s), w: 180 * k, h: 90 * k } : norm(s));
    } else if (s && d.moved && s.t !== "arrow" && s.t !== "num" && s.t !== "text") setShape(d.i, norm(s));
    api.hold(false);
  };

  const keys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const done = () => (e.preventDefault(), e.stopPropagation());
    const s = live.current.shapes[picked];
    if ((e.key === "Delete" || e.key === "Backspace") && s) return done(), remove(picked);
    if (e.key === "Escape") {
      done();
      if (s) return setFig({ mark: -1 });
      if (tool !== "select") return setFig({ tool: "select" });
      stage.current?.blur();
      return api.setCur(null);
    }
    if (e.key === "Enter" && s?.t === "text") return done(), setFig({ typing: true });
    if (e.key === "Enter" && s?.t === "num") return done(), setFig({ note: s.n });
    if (s && e.key.startsWith("Arrow")) {
      done();
      const step = (e.shiftKey ? 10 : 1) * Math.max(1, Math.round(kOf(marks)));
      return setShape(picked, moveMark(s, e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0, e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0));
    }
    const t = KEYS[e.key.toLowerCase()];
    if (!t) return;
    done();
    setFig({ tool: t, ...(t !== "select" && { mark: -1 }) });
  };

  const overlay = useMemo(() => ({ __html: marksSvg(marks, canvasMeasure, true, picked) }), [marks, picked]);
  const typing = active && fig.typing ? marks.shapes[fig.mark] : undefined;
  const list = numbersOf(marks);

  return (
    <figure>
      <div
        ref={stage}
        tabIndex={0}
        role="group"
        aria-label={`Screenshot with ${marks.shapes.length} ${marks.shapes.length === 1 ? "mark" : "marks"}. Pick a tool above, then draw on it.`}
        onKeyDown={keys}
        className={cn("relative mx-auto max-w-full rounded-sm border border-border outline-none [container-type:inline-size]", !ready && !lost && "animate-pulse bg-muted")}
        style={{ width: Math.min(marks.W, 1400), aspectRatio: `${marks.W} / ${marks.H}` }}
      >
        <canvas ref={cv} className="absolute inset-0 size-full rounded-[3px]" aria-hidden="true" />
        {lost ? (
          <p className="absolute inset-0 grid place-content-center p-4 text-center text-sm text-destructive">This picture is missing from this browser. Open the ⠿ menu beside it and choose Use another picture.</p>
        ) : (
          <svg
            ref={svg}
            aria-hidden="true"
            viewBox={`0 0 ${marks.W} ${marks.H}`}
            preserveAspectRatio="none"
            className={cn("absolute inset-0 size-full select-none", !active && "[&_[stroke-dasharray]]:opacity-0")}
            style={{ touchAction: tool === "select" ? "pan-x pan-y pinch-zoom" : "none", cursor: tool === "select" ? "default" : "crosshair" }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            dangerouslySetInnerHTML={overlay}
          />
        )}
        {typing?.t === "text" && <TypeOnPicture key={`${fig.mark}-${api.rev}`} s={typing} m={marks} onText={(text) => setShape(fig.mark, { ...typing, text })} onDone={endTyping} back={() => stage.current?.focus({ preventScroll: true })} />}
      </div>
      {caption}
      {list.length > 0 && (b.showNotes || active) && (
        <>
          <ol aria-label="Notes" className="mt-3 flex flex-col gap-0.5 text-left text-[14.5px]">
            {list.map((s, j) => {
              const i = marks.shapes.indexOf(s);
              return (
                <li key={s.n} className="group/nt flex items-start gap-2.5 rounded-md py-0.5">
                  <span className="mt-px grid size-6 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold" style={{ background: s.c, color: inkOn(s.c), boxShadow: s.c === "#ffffff" ? "inset 0 0 0 1px #0003" : undefined }}>
                    {s.n}
                  </span>
                  <NoteLine
                    n={s.n}
                    value={marks.notes[s.n] ?? ""}
                    focus={active && fig.note === s.n}
                    onFocus={() => {
                      api.setCur(b.id);
                      setFig({ mark: i, note: 0, typing: false });
                    }}
                    onChange={(t) => write({ ...live.current, notes: { ...live.current.notes, [s.n]: t } })}
                    onEnter={() => {
                      api.seal();
                      if (list[j + 1]) setFig({ note: list[j + 1].n });
                      else stage.current?.focus({ preventScroll: true });
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`Delete number ${s.n} and its note`}
                    title="Delete this number"
                    onClick={() => remove(i)}
                    className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-focus-within/nt:opacity-100 group-hover/nt:opacity-100 [&_svg]:size-4"
                  >
                    <X aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ol>
          {!b.showNotes && <p className="mt-1 text-xs text-muted-foreground">These notes are left out of your document. The ⠿ menu beside the picture puts them back.</p>}
        </>
      )}
    </figure>
  );
}

/** A label's words, typed where they sit on the picture. Sizes follow the picture's width on screen. */
function TypeOnPicture({ s, m, onText, onDone, back }: { s: Extract<Mark, { t: "text" }>; m: Marks; onText: (t: string) => void; onDone: () => void; back: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.select();
  }, []);
  const k = kOf(m);
  const w = (px: number) => `${(px * 100) / m.W}cqw`;
  return (
    <input
      ref={ref}
      aria-label="Words on the picture"
      value={s.text}
      placeholder={TYPE_HERE}
      maxLength={200}
      autoComplete="off"
      onChange={(e) => onText(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        back();
      }}
      className="absolute border-0 font-bold outline-2 outline-offset-2 outline-[#2f6fdf] placeholder:text-current placeholder:opacity-70"
      style={{
        left: `${(s.x * 100) / m.W}%`,
        top: `${(s.y * 100) / m.H}%`,
        width: w(canvasMeasure(s.text || TYPE_HERE, 24 * k, 700) + 26 * k),
        height: w(24 * k * 1.6),
        padding: `0 ${w(12 * k)}`,
        fontSize: w(24 * k),
        fontFamily: MARK_FONT,
        borderRadius: w(6 * k),
        background: s.c,
        color: inkOn(s.c),
      }}
    />
  );
}

/** One note under the picture: plain text that grows as you type. */
function NoteLine({ n, value, focus, onFocus, onChange, onEnter }: { n: number; value: string; focus: boolean; onFocus: () => void; onChange: (v: string) => void; onEnter: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const t = ref.current;
    if (!t || !t.offsetParent) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    const ro = new ResizeObserver(fit);
    if (ref.current) ro.observe(ref.current.parentElement!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={`Note ${n}`}
      placeholder="What's this about?"
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onEnter();
        }
      }}
      className="min-w-0 flex-1 resize-none overflow-hidden rounded-sm bg-transparent py-px leading-relaxed outline-none placeholder:text-muted-foreground/70 focus-visible:shadow-[0_1.5px_0_var(--ring)]"
    />
  );
}
