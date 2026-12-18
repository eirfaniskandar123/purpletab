"use client";

import { HelpCircle, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Field } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { addAfter, canvasMeasure, deleteNode, drawFlow, type DrawOptions, type Letters, type Look, type Measure, parseFlow, relabel, roughMeasure, setDir } from "@/lib/flow/flow";
import { cn } from "@/lib/utils";

export interface FlowState {
  src: string;
  look: Look;
  font: Letters;
}

let measureOnce: Measure | null = null;
export const flowMeasure: Measure = (t, px, f) => {
  if (typeof document === "undefined") return roughMeasure(t, px, f);
  measureOnce ??= canvasMeasure();
  return measureOnce(t, px, f);
};

/** Before the page is in the browser there is nothing to measure with, so nothing is drawn. */
const drawEmpty = (src: string): ReturnType<typeof drawState> => ({ model: parseFlow(src), svg: "", w: 0, h: 0, boxes: 0, arrows: 0, rects: new Map(), spots: [] });

/** Draws a flowchart's state; the same drawing the editor shows. */
export function drawState(st: FlowState, sel: string | null = null, more: Pick<DrawOptions, "edit" | "arrow"> = {}) {
  const model = parseFlow(st.src);
  return { model, ...drawFlow(model, { look: st.look, font: st.font, sel, ...more }, flowMeasure) };
}

/**
 * The flowchart editor: the picture on one side, the text and quick buttons on the other.
 * Clicking a box picks it, to change its words or add the next step. Used on its own page and in the docs builder.
 */
export function FlowEditor({ value, onChange, figureTools, wide }: { value: FlowState; onChange: (v: FlowState) => void; figureTools?: (d: ReturnType<typeof drawState>) => React.ReactNode; wide?: boolean }) {
  const [sel, setSel] = useState<string | null>(null);
  // Text is measured with a canvas, so the chart is drawn once the page is in the browser.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const out = useMemo(() => (ready ? drawState(value, sel) : drawEmpty(value.src)), [value, sel, ready]);
  const focusLab = useRef(false);
  const picked = sel ? out.model.nodes.get(sel) : undefined;

  useEffect(() => {
    if (sel && !out.model.nodes.has(sel)) setSel(null);
  }, [out.model, sel]);

  const set = (p: Partial<FlowState>) => onChange({ ...value, ...p });
  const add = (kind: "step" | "q", from: string | null) => {
    const r = addAfter(value.src, kind, from);
    set({ src: r.src });
    focusLab.current = true;
    setSel(r.id);
  };
  const pick = (e: React.MouseEvent | React.KeyboardEvent) => {
    const g = (e.target as Element).closest("[data-box]");
    const id = g?.getAttribute("data-box") ?? null;
    if (id && id !== sel) focusLab.current = true;
    setSel(id);
  };

  return (
    <div className={cn("grid items-start gap-4", wide ? "xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]" : "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
      <div className="flex min-w-0 flex-col gap-3">
        <figure aria-label="Your flowchart" className="flex min-h-48 justify-center overflow-auto rounded-xl border border-border bg-white p-3">
          {out.svg ? (
            // Each box is a button-like group; the picture is also described by the text beside it.
            <div className="w-full max-w-full [&>svg]:mx-auto [&>svg]:block [&>svg]:h-auto [&>svg]:max-w-full" style={{ maxWidth: out.w }} onClick={pick} role="presentation" dangerouslySetInnerHTML={{ __html: out.svg }} />
          ) : !ready ? null : (
            <p className="self-center px-4 py-10 text-center text-sm text-[#555]">
              Write a line like <code className="font-mono">a[First step] --&gt; b[Next step]</code> to start.
            </p>
          )}
        </figure>
        {out.boxes > 0 && (
          <p className="text-[13px] text-muted-foreground">
            {out.boxes} {out.boxes === 1 ? "box" : "boxes"} · {out.arrows} {out.arrows === 1 ? "arrow" : "arrows"} · {out.w} × {out.h} · click a box to change it
          </p>
        )}
        {figureTools?.(out)}
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <Field id="fl-src" label="Your flowchart" note="one arrow per line">
          <Textarea id="fl-src" value={value.src} wrap="off" spellCheck={false} rows={11} onChange={(e) => set({ src: e.target.value })} className="min-h-48 font-mono text-[13px] whitespace-pre [font-variant-ligatures:none]" />
          {out.model.problems.length > 0 && (
            <ul className="flex flex-col gap-1 text-[13px] text-destructive" aria-live="polite">
              {out.model.problems.slice(0, 6).map(([ln, t]) => (
                <li key={`${ln}${t}`}>
                  Line {ln}: {t}
                </li>
              ))}
            </ul>
          )}
        </Field>

        {picked ? (
          <section aria-label="Selected box" className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3">
            <Field id="fl-lab" label="Words in the box">
              <Input
                // A new field for each box, so its words come in fresh and are ready to type over.
                key={picked.id}
                ref={(el) => {
                  if (el && focusLab.current) {
                    focusLab.current = false;
                    el.focus();
                    el.select();
                  }
                }}
                id="fl-lab"
                defaultValue={picked.label}
                autoComplete="off"
                onChange={(e) => {
                  set({ src: relabel(value.src, picked, e.target.value || " ") });
                }}
                onKeyDown={(e) => e.key === "Escape" && setSel(null)}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => add("step", picked.id)}>
                <Plus aria-hidden="true" /> Step after
              </Button>
              <Button variant="outline" size="sm" onClick={() => add("q", picked.id)}>
                <Plus aria-hidden="true" /> Question after
              </Button>
              <Button variant="ghost" size="sm" onClick={() => (set({ src: deleteNode(value.src, picked.id) }), setSel(null))}>
                <Trash2 aria-hidden="true" /> Delete box
              </Button>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => add("step", null)}>
                <Plus aria-hidden="true" /> Add a step
              </Button>
              <Button variant="outline" size="sm" onClick={() => add("q", null)}>
                <Plus aria-hidden="true" /> Add a question
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">Or click a box in the picture to change its words or add the next step. The text updates as you go.</p>
          </div>
        )}

        <Field label="Direction">
          <Segmented
            label="Direction"
            className="[&>button]:whitespace-nowrap"
            value={out.model.dir}
            options={[
              { value: "TD", label: "Top to bottom" },
              { value: "LR", label: "Left to right" },
            ]}
            onChange={(d) => set({ src: setDir(value.src, d) })}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Colours">
            <Segmented<Look>
              label="Colours"
              value={value.look}
              options={[
                { value: "colour", label: "Colour" },
                { value: "plain", label: "Plain" },
              ]}
              onChange={(look) => set({ look })}
            />
          </Field>
          <Field label="Letters">
            <Segmented<Letters>
              label="Letters"
              value={value.font}
              options={[
                { value: "sans", label: "Sans" },
                { value: "serif", label: "Serif" },
              ]}
              onChange={(font) => set({ font })}
            />
          </Field>
        </div>
        <details className="group rounded-xl border border-border px-3 py-2 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-medium">
            <HelpCircle aria-hidden="true" className="size-4 text-muted-foreground" /> How to write it
          </summary>
          <table className="mt-2 w-full text-[13px]">
            <tbody className="[&_td]:py-1 [&_td]:pr-3 [&_td:first-child]:font-mono">
              <tr><td>a[Step]</td><td>A box</td></tr>
              <tr><td>a([Start])</td><td>Start or end</td></tr>
              <tr><td>a{"{Question?}"}</td><td>A question</td></tr>
              <tr><td>a(Step)</td><td>A box with round corners</td></tr>
              <tr><td>a[/Data/]</td><td>Input or output</td></tr>
              <tr><td>a --&gt; b</td><td>An arrow</td></tr>
              <tr><td>a -- Yes --&gt; b</td><td>An arrow with words</td></tr>
              <tr><td>a -.-&gt; b</td><td>A dotted arrow</td></tr>
              <tr><td>a --&gt; b &amp; c</td><td>Arrows to two boxes</td></tr>
              <tr><td>%% note</td><td>A note just for you</td></tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">It&apos;s the flowchart part of Mermaid, so most flowcharts from GitHub, GitLab or Notion paste straight in. Colours, styles and groups are skipped.</p>
        </details>
      </div>
    </div>
  );
}
