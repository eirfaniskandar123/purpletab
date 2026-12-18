"use client";

/**
 * A flowchart in the page that you change where it is: click a box to type in it, press + or Enter for the
 * next step, click an arrow to write on it. The chart is kept as Mermaid text (lib/flow), so every click
 * is a change to that text, and the text can be shown under the picture too.
 */
import { Diamond, Plus, RectangleHorizontal, Spline, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Textarea } from "@/components/ui/input";
import { PICKED_NOTHING } from "@/lib/docs/editing";
import type { Block } from "@/lib/docs/model";
import { placeCaret } from "@/lib/docs/rich";
import { connect, cutArrow, deleteNode, type Drawn, type FlowModel, FONTS, insertBox, type Letters, renameBox, setArrowWords, setShape, type Shape } from "@/lib/flow/flow";
import { cn } from "@/lib/utils";
import type { WriteApi } from "./DocWrite";
import { drawState, flowMeasure } from "./FlowEditor";

type Flow = Extract<Block, { t: "flow" }>;

export const PillIcon = (p: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={p.className}>
    <rect x="2" y="7" width="20" height="10" rx="5" />
  </svg>
);

export function FlowInline({ b, active, api, caption }: { b: Flow; active: boolean; api: WriteApi; caption: ReactNode }) {
  const { fig, setFig } = api;
  // Text is measured with a canvas, so the chart is drawn once the page is in the browser.
  const [room, setRoom] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = host.current!;
    const read = () => setRoom(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const box = active ? fig.box : null;
  const arrow = active ? fig.arrow : -1;
  const link = active ? fig.link : null;
  const typingBox = link ? null : box;
  const out = useMemo(() => (room ? drawState(b.flow, box, { edit: !link, arrow }) : null), [b.flow, box, arrow, link, room]);
  // The same object while the drawing is the same: a new one would draw it again between pressing and letting go, and lose the click.
  const html = useMemo(() => ({ __html: out?.svg ?? "" }), [out]);
  // A picked box can go away: undone, or deleted in the text.
  const here = out && box ? out.rects.get(box) : undefined;
  const spot = out && arrow >= 0 && out.model.edges[arrow] ? out.spots[arrow] : undefined;

  const write = (src: string) => api.setFigure({ ...b, flow: { ...b.flow, src } });
  /** A change of shape or arrows is its own undo step. */
  const step = (src: string) => {
    api.seal();
    write(src);
    api.seal();
  };
  const leave = () => {
    setFig(PICKED_NOTHING);
    stage.current?.focus({ preventScroll: true });
  };
  const add = (from: string) => {
    const r = insertBox(b.flow.src, "box", from);
    step(r.src);
    setFig({ ...PICKED_NOTHING, box: r.id });
  };

  const click = (e: React.MouseEvent) => {
    const t = e.target as Element;
    if (t.closest("[data-flow-ui]")) return;
    api.setCur(b.id);
    const to = t.closest("[data-box]")?.getAttribute("data-box");
    if (link) {
      if (!to) return setFig({ link: null });
      const next = connect(b.flow.src, link, to);
      if (next === b.flow.src) {
        api.say("Those two are already connected.");
        return leave();
      }
      step(next);
      leave();
      return api.say("Arrow added. Click it to write on it.");
    }
    if (to) return setFig({ ...PICKED_NOTHING, box: to });
    const a = t.closest("[data-arrow]")?.getAttribute("data-arrow");
    if (a) return setFig({ ...PICKED_NOTHING, arrow: Number(a) });
    leave();
  };

  const labelKeys = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const done = () => (e.preventDefault(), e.stopPropagation());
    if (e.key === "Enter") {
      done();
      if (box && !e.shiftKey && out?.model.nodes.get(box)?.shape !== "pill") add(box);
      else leave();
    } else if (e.key === "Escape") {
      done();
      leave();
    } else if (e.key === "Tab" && box && out) {
      done();
      const ids = [...out.model.nodes.keys()];
      setFig({ ...PICKED_NOTHING, box: ids[(ids.indexOf(box) + (e.shiftKey ? ids.length - 1 : 1)) % ids.length] });
    }
  };

  const wide = out ? Math.min(out.w, room) : 0;
  const k = out?.w ? wide / out.w : 1;

  return (
    <figure>
      <div ref={host} className="rounded-lg bg-white px-0 py-2 ring-1 ring-border">
        {out?.svg ? (
          <div
            ref={stage}
            tabIndex={0}
            role="group"
            aria-label={`Flowchart with ${out.boxes} ${out.boxes === 1 ? "box" : "boxes"}. Press Enter to change the first box.`}
            className={cn("relative mx-auto outline-none [&>div>svg]:block [&>div>svg]:h-auto [&>div>svg]:w-full [&_[data-box]:hover>:is(rect,polygon,circle)]:[stroke-width:3]", link && "[&_[data-box]:hover>:is(rect,polygon,circle)]:stroke-[#f25a18]")}
            style={{ width: wide }}
            onClick={click}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter") {
                e.preventDefault();
                api.setCur(b.id);
                setFig({ ...PICKED_NOTHING, box: out.model.nodes.keys().next().value ?? null });
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (link) return setFig({ link: null });
                stage.current?.blur();
                api.setCur(null);
              }
            }}
          >
            <div dangerouslySetInnerHTML={html} />
            {typingBox && here && (
              <Words
                key={`${typingBox}-${api.rev}`}
                label="Words in the box"
                text={out.model.nodes.get(typingBox)!.label}
                onText={(t) => write(renameBox(b.flow.src, typingBox, t))}
                onKeyDown={labelKeys}
                className="flex flex-col justify-center text-center [overflow-wrap:anywhere]"
                style={{
                  left: here.x * k,
                  top: here.y * k,
                  width: here.w * k,
                  height: here.h * k,
                  padding: `0 ${(here.shape === "diamond" ? here.w * 0.16 : 10) * k}px`,
                  font: `${14 * k}px/${18 * k}px ${FONTS[b.flow.font]}`,
                }}
              />
            )}
            {spot && (
              <Words
                key={`a${arrow}-${api.rev}`}
                label="Words on the arrow"
                text={out.model.edges[arrow].label}
                onText={(t) => write(setArrowWords(b.flow.src, arrow, t))}
                onKeyDown={labelKeys}
                className="whitespace-nowrap rounded-full bg-white px-1.5 text-center outline-[1.5px] outline-[#f25a18]"
                style={arrowBox(out, arrow, spot, k, b.flow.font)}
              />
            )}
            {here && !link && (
              <button
                type="button"
                data-flow-ui
                aria-label="Add the next step"
                title="Add the next step (Enter)"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => add(box!)}
                className="absolute z-[3] grid size-[26px] place-items-center rounded-full border-2 border-white bg-[#0f1115] text-white hover:bg-[#f25a18] hover:text-[#0f1115] [&_svg]:size-4"
                style={out.model.dir === "LR" ? { left: (here.x + here.w) * k + 4, top: (here.y + here.h / 2) * k - 13 } : { left: (here.x + here.w / 2) * k - 13, top: (here.y + here.h) * k + 4 }}
              >
                <Plus aria-hidden="true" />
              </button>
            )}
            {(here || spot) && (
              <Tip x={(here ? here.x + here.w / 2 : spot![0]) * k} y={(here ? here.y : spot![1] - 12) * k} room={room} wide={wide}>
                {link ? (
                  <>
                    <span className="px-2">Click the box the arrow goes to</span>
                    <TipButton onClick={() => setFig({ link: null })}>Cancel</TipButton>
                  </>
                ) : here ? (
                  <BoxTools
                    model={out.model}
                    id={box!}
                    onShape={(s) => step(setShape(b.flow.src, box!, s))}
                    onConnect={() => {
                      setFig({ link: box });
                      stage.current?.focus({ preventScroll: true });
                    }}
                    onDelete={() => {
                      step(deleteNode(b.flow.src, box!));
                      leave();
                    }}
                  />
                ) : (
                  <>
                    {["Yes", "No"].map((t) => (
                      <TipButton
                        key={t}
                        onClick={() => {
                          step(setArrowWords(b.flow.src, arrow, t));
                          leave();
                        }}
                      >
                        {t}
                      </TipButton>
                    ))}
                    <TipLine />
                    <TipButton
                      onClick={() => {
                        step(cutArrow(b.flow.src, arrow));
                        leave();
                      }}
                    >
                      <Trash2 aria-hidden="true" /> Delete arrow
                    </TipButton>
                  </>
                )}
              </Tip>
            )}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-[#5b626d]">{out ? "This flowchart is empty. Use Step above to add the first box." : ""}</p>
        )}
      </div>
      {active && fig.text && <AsText src={b.flow.src} problems={out?.model.problems ?? []} onChange={write} onFocus={() => setFig(PICKED_NOTHING)} />}
      {caption}
    </figure>
  );
}

function arrowBox(d: Drawn & { model: FlowModel }, i: number, [x, y]: [number, number], k: number, font: Letters): React.CSSProperties {
  const w = Math.max(60, flowMeasure(d.model.edges[i].label, 12.5, font) + 26);
  return { left: (x - w / 2) * k, top: (y - 11) * k, width: w * k, height: 22 * k, font: `${12.5 * k}px/${22 * k}px ${FONTS[font]}` };
}

/** Words typed on the drawing. Filled once, so the caret stays put while the chart redraws around it. */
function Words({ label, text, onText, className, ...rest }: { label: string; text: string; onText: (t: string) => void } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.textContent = text;
    placeCaret(el, "end");
    if (text) getSelection()?.selectAllChildren(el);
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      data-flow-ui
      role="textbox"
      aria-label={label}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      onInput={(e) => onText((e.currentTarget.textContent ?? "").replace(/\s+/g, " "))}
      onPaste={(e) => {
        if (e.clipboardData.files.length) return;
        e.preventDefault();
        e.stopPropagation();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ").slice(0, 300));
      }}
      className={cn("absolute z-[2] cursor-text text-[#111111] outline-none", className)}
      {...rest}
    />
  );
}

/** The dark bar over the picked box or arrow, kept inside the page's width. */
function Tip({ x, y, room, wide, children }: { x: number; y: number; room: number; wide: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setW(el.offsetWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const edge = (room - wide) / 2;
  return (
    <div
      ref={ref}
      data-flow-ui
      role="toolbar"
      aria-label="Change this"
      onPointerDown={(e) => e.preventDefault()}
      className="absolute z-[4] flex h-[38px] items-center gap-0.5 whitespace-nowrap rounded-[10px] bg-[#0f1115] p-1 text-[13px] text-[#f4f5f7] shadow-[0_6px_18px_rgb(0_0_0/0.22)]"
      style={{ left: Math.max(4 - edge, Math.min(x - w / 2, room - edge - w - 4)), top: y - 48 }}
    >
      {children}
    </div>
  );
}

const TipLine = () => <i className="mx-1 h-[18px] w-px bg-[#4b515c]" />;

function TipButton({ on, children, ...rest }: { on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={on} className={cn("inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1.5 rounded-[7px] px-1.5 font-medium [&_svg]:size-4", on ? "bg-[#f4f5f7] text-[#0f1115]" : "hover:bg-[#2e333c]")} {...rest}>
      {children}
    </button>
  );
}

const SHAPES: [Shape, string, ReactNode][] = [
  ["box", "Step", <RectangleHorizontal key="b" aria-hidden="true" />],
  ["diamond", "Question", <Diamond key="q" aria-hidden="true" />],
  ["pill", "Start or end", <PillIcon key="p" />],
];

function BoxTools({ model, id, onShape, onConnect, onDelete }: { model: FlowModel; id: string; onShape: (s: Shape) => void; onConnect: () => void; onDelete: () => void }) {
  const now = model.nodes.get(id)?.shape;
  return (
    <>
      {SHAPES.map(([s, name, icon]) => (
        <TipButton key={s} on={now === s} title={name} aria-label={name} onClick={() => onShape(s)}>
          {icon}
        </TipButton>
      ))}
      <TipLine />
      <TipButton title="Draw an arrow to another box" onClick={onConnect}>
        <Spline aria-hidden="true" /> Connect
      </TipButton>
      <TipButton title="Delete this box" aria-label="Delete this box" onClick={onDelete}>
        <Trash2 aria-hidden="true" />
      </TipButton>
    </>
  );
}

function AsText({ src, problems, onChange, onFocus }: { src: string; problems: [number, string][]; onChange: (s: string) => void; onFocus: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div className="mt-2.5 flex flex-col gap-1.5">
      <Textarea
        ref={ref}
        aria-label="Flowchart as text"
        value={src}
        wrap="off"
        spellCheck={false}
        rows={Math.min(24, Math.max(5, src.split("\n").length + 1))}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
        className="resize-none whitespace-pre font-mono text-[13px] [font-variant-ligatures:none]"
      />
      {problems.length > 0 && (
        <ul aria-live="polite" className="flex flex-col gap-1 text-[13px] text-destructive">
          {problems.slice(0, 6).map(([ln, t]) => (
            <li key={`${ln}${t}`}>
              Line {ln}: {t}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        One arrow per line, the same as Mermaid: <code className="font-mono [font-variant-ligatures:none]">a[Step] --&gt; b{"{Question?}"}</code>. Flowcharts from GitHub or Notion paste straight in.
      </p>
    </div>
  );
}
