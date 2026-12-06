"use client";

import { useState, type ReactNode } from "react";
import { BREAKPOINTS, BREAKPOINT_NAMES, LOOKS, withLook, type Breakpoints, type LookId, type UiSettings } from "@/lib/ui-theme/settings";
import { Chip } from "./card/Chip";
import { ChipGroup } from "./card/ChipGroup";
import { Choice, Lead, Section } from "./card/Parts";
import { ThemeCard, type CardDetails } from "./card/ThemeCard";
import { Hint } from "./controls";
import type { Builder } from "./useBuilder";

const LOOK_NOTE: Record<LookId, string> = {
  classic: "Square-ish, plain lines",
  modern: "Light corners and a soft shadow",
  soft: "Round and airy, no borders",
  bold: "Thick borders, hard shadows",
};
const BORDERS: [number, string, string][] = [[0, "None", "Cards and fields have no outline"], [1, "Thin", "A fine 1px line"], [2, "Thick", "A strong 2px line"], [3, "Heavy", "A very strong 3px line"]];
const SHADOWS: [UiSettings["shadow"], string, string][] = [["none", "None", "Flat"], ["subtle", "Subtle", "A hint of depth"], ["raised", "Raised", "Cards lift off the page"], ["offset", "Offset", "Hard, graphic shadows"]];
const SPACING: [UiSettings["density"], string, string][] = [["compact", "Compact", "Tighter padding, fits more"], ["comfy", "Comfortable", "Bootstrap's spacing"], ["roomy", "Roomy", "More air"]];

/** The sample box for a look: its corners, border and shadow. */
function LookDemo({ id }: { id: LookId }) {
  return (
    <span className="flex h-8 w-[88px] shrink-0 flex-col justify-center gap-1.5 rounded-lg bg-surface p-1.5" aria-hidden="true">
      <i className="block h-3 bg-primary" style={{ borderRadius: LOOKS[id].radius, border: LOOKS[id].border > 1 ? "2px solid currentColor" : undefined, boxShadow: id === "bold" ? "3px 3px 0 currentColor" : id === "soft" ? "0 6px 12px -4px var(--glow)" : undefined }} />
    </span>
  );
}

/** The screen widths where md:/lg: classes switch on. */
function Breakpoints_({ b }: { b: Builder }) {
  const s = b.settings;
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const commit = (next: Record<string, string>) => {
    const vals = BREAKPOINT_NAMES.map((k) => Number(next[k] ?? s.breakpoints[k]));
    const ok = vals.every((v, i) => Number.isInteger(v) && v >= 200 && v <= 4000 && (i === 0 || v > vals[i - 1]));
    if (!ok) return setProblem("Each width must be a whole number from 200 to 4000, wider than the one before.");
    setProblem("");
    b.update({ breakpointPreset: "custom", breakpoints: Object.fromEntries(BREAKPOINT_NAMES.map((k, i) => [k, vals[i]])) as Breakpoints });
  };
  const custom = s.breakpointPreset === "custom";
  return (
    <>
      <div role="group" aria-label="Screen sizes" className="flex flex-col gap-2">
        <Choice
          selected={!custom}
          onClick={() => {
            setDraft({});
            setProblem("");
            b.update({ breakpointPreset: "bootstrap", breakpoints: { ...BREAKPOINTS.bootstrap } });
          }}
          title="Bootstrap's"
          desc="sm 576 · md 768 · lg 992 · xl 1200 · xxl 1400"
        />
        <Choice selected={custom} onClick={() => b.update({ breakpointPreset: "custom", breakpoints: s.breakpoints })} title="Custom" desc="Set your own widths" />
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {BREAKPOINT_NAMES.map((k) => (
          <label key={k} className="flex flex-col gap-1 font-mono text-xs font-semibold">
            {k}
            <input
              inputMode="numeric"
              aria-label={`${k} width in pixels`}
              disabled={!custom}
              value={draft[k] ?? String(s.breakpoints[k])}
              onChange={(e) => {
                const next = { ...draft, [k]: e.target.value };
                setDraft(next);
                commit(next);
              }}
              className="h-8 w-full min-w-0 rounded-md border border-border bg-card px-1.5 text-[12.5px] font-normal disabled:text-muted-foreground"
            />
          </label>
        ))}
      </div>
      {problem && (
        <p role="alert" className="text-xs text-destructive">
          {problem}
        </p>
      )}
      <Hint>
        A class like <code>md:ui-btn-lg</code> switches on at the <b>md</b> width and wider. Keep Bootstrap&apos;s widths so components change at the same widths as your grid, unless your template changed them.
      </Hint>
    </>
  );
}

/** Step 4. The shape of components as chips; click one and its details slide in. */
export function ShapeCard({ b, left }: { b: Builder; left: ReactNode }) {
  const s = b.settings;
  const [sel, setSel] = useState<string | null>(null);
  const toggle = (k: string) => setSel(sel === k ? null : k);
  const L = LOOKS[s.look];
  const sample = { borderRadius: s.radius };
  const list = <T extends string | number>(label: string, value: T, rows: [T, string, string][], set: (v: T) => void) => (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      {rows.map(([v, t, d]) => (
        <Choice key={String(v)} selected={value === v} onClick={() => set(v)} title={t} desc={d} />
      ))}
    </div>
  );

  let details: CardDetails | null = null;
  if (sel === "style") {
    details = {
      key: sel,
      title: "Style",
      sub: "Sets corners, borders, shadows and spacing together.",
      lead: <Lead>◻</Lead>,
      body: (
        <>
          <div role="group" aria-label="Style" className="flex flex-col gap-2">
            {(Object.keys(LOOKS) as LookId[]).map((id) => (
              <Choice key={id} selected={s.look === id} onClick={() => b.replace(withLook(s, id))} lead={<LookDemo id={id} />} title={LOOKS[id].label} desc={LOOK_NOTE[id]} />
            ))}
          </div>
          <Hint>Pick a style first, then fine-tune corners, borders, shadows and spacing in the other items.</Hint>
        </>
      ),
    };
  } else if (sel === "corners") {
    details = {
      key: sel,
      title: "Corners",
      sub: "How round buttons, inputs and cards are.",
      lead: <Lead>◜</Lead>,
      body: (
        <>
          <Section title={`${s.radius}px`}>
            <input type="range" min={0} max={24} value={s.radius} onChange={(e) => b.update({ radius: Number(e.target.value) })} aria-label="Corner size in pixels" className="accent-primary" />
          </Section>
          <div className="flex gap-2.5">
            <span className="bg-primary px-[18px] py-2 text-sm font-semibold text-primary-foreground" style={sample}>
              Button
            </span>
            <span className="border border-border px-[18px] py-2 text-sm" style={sample}>
              Input
            </span>
          </div>
        </>
      ),
    };
  } else if (sel === "borders") details = { key: sel, title: "Borders", sub: "The outline of cards, fields and buttons.", lead: <Lead>▢</Lead>, body: list("Borders", s.border, BORDERS, (border) => b.update({ border })) };
  else if (sel === "shadows") details = { key: sel, title: "Shadows", sub: "How much cards and menus lift off the page.", lead: <Lead>◧</Lead>, body: list("Shadows", s.shadow, SHADOWS, (shadow) => b.update({ shadow })) };
  else if (sel === "spacing") details = { key: sel, title: "Spacing", sub: "How much room there is inside components.", lead: <Lead>≡</Lead>, body: list("Spacing", s.density, SPACING, (density) => b.update({ density })) };
  else if (sel === "screens") details = { key: sel, title: "Screen sizes", sub: "The widths where classes like md:ui-btn-lg switch on.", lead: <Lead>▭</Lead>, body: <Breakpoints_ b={b} /> };

  const changed = s.radius !== L.radius || s.border !== L.border || s.shadow !== L.shadow || s.density !== L.density;
  return (
    <ThemeCard label="Shape" left={left} details={details} onClose={() => setSel(null)}>
      <p className="text-sm text-muted-foreground">Click an item to change it. The preview updates as you go.</p>
      <ChipGroup title="Look" note={changed ? `Corners, borders and shadows together · based on ${L.label}, changed` : "Corners, borders and shadows together"}>
        <Chip id="style" label="Style" value={L.label} lead={<i className="block size-3.5 border-2 border-current" style={{ borderRadius: Math.min(s.radius, 7) }} />} selected={sel === "style"} onClick={() => toggle("style")} />
      </ChipGroup>
      <ChipGroup title="Details" note="Fine-tune the shape">
        <Chip id="corners" label="Corners" value={`${s.radius}px`} lead="◜" selected={sel === "corners"} onClick={() => toggle("corners")} />
        <Chip id="borders" label="Borders" value={BORDERS.find((x) => x[0] === s.border)?.[1]} lead="▢" selected={sel === "borders"} onClick={() => toggle("borders")} />
        <Chip id="shadows" label="Shadows" value={SHADOWS.find((x) => x[0] === s.shadow)?.[1]} lead="◧" selected={sel === "shadows"} onClick={() => toggle("shadows")} />
        <Chip id="spacing" label="Spacing" value={SPACING.find((x) => x[0] === s.density)?.[1]} lead="≡" selected={sel === "spacing"} onClick={() => toggle("spacing")} />
      </ChipGroup>
      <ChipGroup title="Screen sizes" note="When responsive classes switch on">
        <Chip id="screens" label="Screen sizes" value={s.breakpointPreset === "custom" ? "Custom" : "Bootstrap's"} lead="▭" selected={sel === "screens"} onClick={() => toggle("screens")} />
      </ChipGroup>
    </ThemeCard>
  );
}

