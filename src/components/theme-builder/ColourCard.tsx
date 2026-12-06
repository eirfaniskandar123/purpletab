"use client";

import { Star, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ColourField, type Swatch } from "@/components/ui/colour-picker";
import { SelectMenu } from "@/components/ui/select-menu";
import { colorLabel, darkerShade, readability, type Check } from "@/lib/ui-theme/builder";
import { themeSurfaces } from "@/lib/ui-theme/css";
import { freeName, hueName, isHueName } from "@/lib/ui-theme/from-palette";
import { buildScale, contrast } from "@/lib/ui-theme/scale";
import {
  DEFAULT_UI,
  GRADIENT_ANGLES,
  MAX_EXTRA_COLORS,
  SHADES,
  colorHex,
  colorNameProblem,
  colorNames,
  withColor,
  type UiColor,
  type UiSettings,
} from "@/lib/ui-theme/settings";
import { cn } from "@/lib/utils";
import { Chip } from "./card/Chip";
import { ChipGroup } from "./card/ChipGroup";
import { ThemeCard, type CardDetails } from "./card/ThemeCard";
import { Hint, Seg } from "./controls";
import type { Builder } from "./useBuilder";

const NOTES: Record<UiColor, string> = {
  primary: "Buttons, links, focus rings and highlights.",
  secondary: "Quieter buttons and badges.",
  success: "Saved, paid, done.",
  warning: "Careful, or almost there.",
  danger: "Errors and delete buttons.",
  info: "Tips and neutral notes.",
};
const GREYS = { gray: "Gray", cool: "Cool", warm: "Warm", brand: "Tinted" } as const;
const DARK_MODES = { attribute: "data-bs-theme", device: "Also the device", off: "Light only" } as const;
const ARROWS: Record<number, string> = { 0: "↑", 45: "↗", 90: "→", 135: "↘", 180: "↓", 225: "↙", 270: "←", 315: "↖" };
const ADD_POOL = ["#db2777", "#0d9488", "#ca8a04", "#9333ea", "#2563eb", "#65a30d", "#ea580c"];

/** A colour by name ("primary", "primary-800") as a hex code. */
function hexOfRef(s: UiSettings, ref: string): string {
  const name = colorNames(s).find((n) => ref === n || (ref.startsWith(`${n}-`) && SHADES.includes(Number(ref.slice(n.length + 1)) as (typeof SHADES)[number])));
  if (!name) return "#000000";
  const shade = ref.slice(name.length + 1);
  return shade ? buildScale(colorHex(s, name)).shades[Number(shade) as (typeof SHADES)[number]] : colorHex(s, name);
}

/** The theme's own colours, offered as swatches in every colour picker of the step. */
const themeSwatches = (s: UiSettings): Swatch[] => colorNames(s).map((c) => ({ name: c, hex: colorHex(s, c) }));

/** One readability line: a sample, what it checks, the ratio and whether it passes. */
function CheckRow({ c, onFix }: { c: Check; onFix?: () => void }) {
  const v = c.ratio >= 4.5 ? "ok" : c.ratio >= 3 ? "mid" : "bad";
  return (
    <li className="flex items-center gap-2 text-[13px]">
      <span className="grid h-6 w-9 shrink-0 place-items-center rounded-md text-[11px] font-bold ring-1 ring-border" style={{ background: c.bg, color: c.fg }} aria-hidden="true">
        Aa
      </span>
      <span className="min-w-0 flex-1">
        {c.label}
        {v !== "ok" && onFix && (
          <button type="button" onClick={onFix} className="ml-2 text-xs text-primary underline underline-offset-2">
            Use a darker shade
          </button>
        )}
      </span>
      <span className="font-mono text-xs text-muted-foreground">{c.ratio.toFixed(1)}</span>
      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", v === "ok" ? "bg-success/15 text-success" : v === "mid" ? "bg-amber-400/15 text-amber-400" : "bg-destructive/15 text-destructive")}>
        {v === "ok" ? "Passes" : v === "mid" ? "Large text only" : "Hard to read"}
      </span>
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

/** Every shade from 50 to 950, with the contrast of the text on top. The ringed one is your exact colour. */
function Shades({ hex, name }: { hex: string; name: string }) {
  const scale = useMemo(() => buildScale(hex), [hex]);
  return (
    <Section title="Shades, 50 to 950">
      <div className="grid grid-cols-11 gap-1">
        {SHADES.map((sh) => {
          const h = scale.shades[sh];
          const white = contrast(h, "#ffffff");
          const dark = contrast(h, "#111111");
          const useWhite = white >= dark;
          return (
            <div key={sh} className="flex min-w-0 flex-col items-center gap-1">
              <span
                title={`${name}-${sh} ${h}`}
                className={cn("grid h-10 w-full place-items-center rounded-md text-[10px] font-semibold", sh === scale.anchor && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
                style={{ background: h, color: useWhite ? "#fff" : "#111" }}
              >
                {(useWhite ? white : dark).toFixed(1)}
              </span>
              <span className={cn("font-mono text-[10px] text-muted-foreground", sh === scale.anchor && "font-semibold text-foreground")}>{sh}</span>
            </div>
          );
        })}
      </div>
      <Hint>
        Use a shade by name: <code>ui-btn-{name}-700</code>.
      </Hint>
    </Section>
  );
}

/** The name of a colour of your own. A name that can't be used yet stays as you type it, and the saved name stays until it's fixed. */
function ExtraName({ index, b }: { index: number; b: Builder }) {
  const list = b.settings.extraColors;
  const c = list[index];
  const [draft, setDraft] = useState<string | null>(null);
  const others = list.filter((_, j) => j !== index).map((x) => x.name);
  const problem = draft !== null ? colorNameProblem(draft, others) : null;
  return (
    <Section title="Name">
      <input
        value={draft ?? c.name}
        aria-label="Name of this colour"
        aria-invalid={!!problem}
        aria-describedby={problem ? "extra-colour-problem" : undefined}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          const v = e.target.value.toLowerCase().replace(/\s+/g, "-");
          if (colorNameProblem(v, others)) setDraft(v);
          else {
            setDraft(null);
            b.update({ extraColors: list.map((x, j) => (j === index ? { ...x, name: v } : x)) });
          }
        }}
        onBlur={() => setDraft(null)}
        className={cn("h-9 rounded-lg border border-border bg-surface px-2.5 font-mono text-[13px] outline-none focus:border-ring", problem && "border-destructive focus:border-destructive")}
      />
      {problem && (
        <p id="extra-colour-problem" role="alert" className="text-xs text-destructive">
          {problem} Until then it stays “{c.name}”.
        </p>
      )}
    </Section>
  );
}

/** The details of one colour: its code, whether text on it reads well, and its shades. */
function ColourDetails({ b, name, extraIndex, onGone }: { b: Builder; name: string; extraIndex: number | null; onGone: () => void }) {
  const s = b.settings;
  const hex = colorHex(s, name);
  const checks = useMemo(() => readability(s).filter((c) => c.fix === name), [s, name]);
  const set = (h: string) => b.update(withColor(s, name, h));
  const builtIn = extraIndex === null ? (name as UiColor) : null;
  return (
    <>
      {extraIndex !== null && <ExtraName key={extraIndex} index={extraIndex} b={b} />}
      <Section title="Colour">
        <ColourField value={hex} onChange={set} label={name === "primary" ? "Brand colour" : `${colorLabel(name)} colour`} swatches={themeSwatches(s)} className="self-start" />
      </Section>
      <Section title="Can people read it?">
        <ul className="flex flex-col gap-1.5">
          {checks.map((c) => (
            <CheckRow key={c.label} c={c} onFix={() => set(darkerShade(hex))} />
          ))}
        </ul>
      </Section>
      <Shades hex={hex} name={name} />
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {builtIn && (
          <button
            type="button"
            disabled={hex === DEFAULT_UI.colors[builtIn]}
            onClick={() => set(DEFAULT_UI.colors[builtIn])}
            className="h-8 rounded-lg border border-border px-3 text-[13px] font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            Back to default
          </button>
        )}
        {extraIndex !== null && (
          <>
            <button
              type="button"
              onClick={() => {
                // Swap with the main colour. A name made from the colour's hue follows the new colour.
                const c = s.extraColors[extraIndex];
                const others = s.extraColors.filter((_, j) => j !== extraIndex).map((x) => x.name);
                const newName = isHueName(c.name, c.hex) ? freeName(hueName(s.colors.primary), others) : c.name;
                b.update({ colors: { ...s.colors, primary: c.hex }, extraColors: s.extraColors.map((x, j) => (j === extraIndex ? { name: newName, hex: s.colors.primary } : x)) });
                onGone();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] font-medium hover:bg-muted"
            >
              <Star className="size-3.5" aria-hidden="true" /> Make this the main colour
            </button>
            <button
              type="button"
              onClick={() => {
                b.update({ extraColors: s.extraColors.filter((_, j) => j !== extraIndex) });
                onGone();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" aria-hidden="true" /> Remove
            </button>
          </>
        )}
      </div>
    </>
  );
}

/** The theme gradient (ui-bg-gradient, ui-text-gradient): from, an optional middle, to, and a direction. */
function GradientControls({ b }: { b: Builder }) {
  const s = b.settings;
  const g = s.gradient;
  const names = colorNames(s);
  const groups = names.map((n) => ({
    label: colorLabel(n),
    items: [{ value: n, label: colorLabel(n), dot: colorHex(s, n) }, ...SHADES.map((sh) => ({ value: `${n}-${sh}`, label: `${colorLabel(n)} ${sh}`, dot: hexOfRef(s, `${n}-${sh}`) }))],
  }));
  const set = (part: Partial<typeof g>) => b.update({ gradient: { ...g, ...part } });
  return (
    <>
      <div className="flex h-16 items-center justify-center rounded-lg text-lg font-semibold text-white ring-1 ring-white/10" style={{ backgroundImage: gradientCss(s) }} role="img" aria-label="Your theme gradient">
        <span className="drop-shadow">Big sale</span>
      </div>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-[13px] text-muted-foreground">
        <span aria-hidden="true">From</span>
        <SelectMenu label="Gradient from" size="sm" search="Find a colour" value={g.from} onChange={(from) => set({ from })} groups={groups} className="w-full" />
        <span aria-hidden="true">Middle</span>
        <SelectMenu label="Gradient middle" size="sm" search="Find a colour" value={g.via || "none"} onChange={(via) => set({ via: via === "none" ? "" : via })} groups={[{ items: [{ value: "none", label: "No middle colour" }] }, ...groups]} className="w-full" />
        <span aria-hidden="true">To</span>
        <SelectMenu label="Gradient to" size="sm" search="Find a colour" value={g.to} onChange={(to) => set({ to })} groups={groups} className="w-full" />
      </div>
      <Seg label="Gradient direction" full value={g.angle} options={GRADIENT_ANGLES.map((a): [number, string] => [a, ARROWS[a]])} onChange={(angle) => set({ angle })} />
      <Hint>
        One class for heroes and headers: <code>ui-bg-gradient</code>, or <code>ui-text-gradient</code> for gradient text. <code>ui-bg-gradient-{s.extraColors[0]?.name ?? "success"}</code> works for any colour.
      </Hint>
    </>
  );
}

const gradientCss = (s: UiSettings) => `linear-gradient(${s.gradient.angle}deg, ${[s.gradient.from, s.gradient.via, s.gradient.to].filter(Boolean).map((r) => hexOfRef(s, r)).join(", ")})`;

/** Greys, with the two readability checks that depend on them. */
function GreysDetails({ b }: { b: Builder }) {
  const s = b.settings;
  const checks = useMemo(() => readability(s).filter((c) => c.label === "Grey helper text" || c.label === "Brand links on the background"), [s]);
  return (
    <>
      <Section title="Tone of the greys">
        <Seg label="Greys" full value={s.neutral} options={Object.entries(GREYS).map(([k, v]) => [k as keyof typeof GREYS, v])} onChange={(neutral) => b.update({ neutral })} />
        <Hint>The page background, borders, cards and helper text all use the greys. Tinted mixes your brand colour into them.</Hint>
      </Section>
      <Section title="Can people read it?">
        <ul className="flex flex-col gap-1.5">
          {checks.map((c) => (
            <CheckRow key={c.label} c={c} onFix={c.fix ? () => b.update(withColor(s, c.fix!, darkerShade(colorHex(s, c.fix!)))) : undefined} />
          ))}
        </ul>
      </Section>
    </>
  );
}

function DarkDetails({ b }: { b: Builder }) {
  const s = b.settings;
  return (
    <Section title="When components turn dark">
      <Seg label="Dark mode" full value={s.dark} options={Object.entries(DARK_MODES).map(([k, v]) => [k as keyof typeof DARK_MODES, k === "attribute" ? "Follows data-bs-theme" : v])} onChange={(dark) => b.update({ dark })} />
      <Hint>
        {s.dark === "attribute"
          ? 'Components turn dark inside data-bs-theme="dark", the switch Bootstrap uses. A light page stays light, even on a computer set to dark mode.'
          : s.dark === "device"
            ? 'Also dark when the device is set to dark mode, unless the page says data-bs-theme="light".'
            : "Components always stay light."}
      </Hint>
    </Section>
  );
}

const MAIN: UiColor[] = ["primary", "secondary"];
const STATUS: UiColor[] = ["success", "warning", "danger", "info"];

/** Step 2. Your colours as chips; click one and its details slide in. */
export function ColourCard({ b, left }: { b: Builder; left: ReactNode }) {
  const s = b.settings;
  const [picked, setPicked] = useState<string | null>(null);
  // A colour that's gone (another theme, or removed) leaves nothing open.
  const sel = picked && (picked.startsWith("x:") ? Number(picked.slice(2)) < s.extraColors.length : true) ? picked : null;
  const toggle = (key: string) => setPicked(sel === key ? null : key);
  const light = themeSurfaces(s).light;
  const extraIndex = sel?.startsWith("x:") ? Number(sel.slice(2)) : null;

  const addColour = () => {
    const list = s.extraColors;
    if (list.length >= MAX_EXTRA_COLORS) return;
    let k = 1;
    while (list.some((c) => c.name === `colour-${k}`)) k++;
    b.update({ extraColors: [...list, { name: `colour-${k}`, hex: ADD_POOL.find((h) => !list.some((c) => c.hex === h)) ?? ADD_POOL[0] }] });
    setPicked(`x:${list.length}`);
  };

  let details: CardDetails | null = null;
  if (sel) {
    if (extraIndex !== null) {
      const c = s.extraColors[extraIndex];
      details = { key: sel, title: c.name, sub: "One of your own colours. It works like the built-in ones.", body: <ColourDetails b={b} name={c.name} extraIndex={extraIndex} onGone={() => setPicked(null)} /> };
    } else if (sel === "greys") details = { key: sel, title: "Greys", sub: "Backgrounds, borders and helper text.", body: <GreysDetails b={b} /> };
    else if (sel === "gradient") details = { key: sel, title: "Gradient", sub: "For heroes, headers and gradient text.", body: <GradientControls b={b} /> };
    else if (sel === "dark") details = { key: sel, title: "Dark mode", sub: "How components know to go dark.", body: <DarkDetails b={b} /> };
    else details = { key: sel, title: colorLabel(sel), sub: NOTES[sel as UiColor], body: <ColourDetails b={b} name={sel} extraIndex={null} onGone={() => setPicked(null)} /> };
  }

  const chip = (c: UiColor) => <Chip key={c} id={c} label={colorLabel(c)} value={s.colors[c]} dot={s.colors[c]} selected={sel === c} onClick={() => toggle(c)} />;
  return (
    <ThemeCard label="Colours" left={left} details={details} onClose={() => setPicked(null)}>
      <p className="text-sm text-muted-foreground">Click a colour to change it. Every colour gets shades from 50 to 950.</p>
      <ChipGroup title="Main" note="Your brand colour and one to go with it.">
        {MAIN.map(chip)}
      </ChipGroup>
      <ChipGroup title="Status" note="Saved, careful, error and tip.">
        {STATUS.map(chip)}
      </ChipGroup>
      <ChipGroup title="Additional colours" note={s.extraColors.length ? "Yours. They work like the built-in colours." : "Add your own, like an accent."}>
        {s.extraColors.map((c, i) => (
          <Chip key={i} id={`x:${i}`} label={c.name} value={c.hex} dot={c.hex} selected={sel === `x:${i}`} onClick={() => toggle(`x:${i}`)} />
        ))}
        <Chip id="add" add label={s.extraColors.length >= MAX_EXTRA_COLORS ? `Up to ${MAX_EXTRA_COLORS} colours` : "Add new colour"} disabled={s.extraColors.length >= MAX_EXTRA_COLORS} onClick={addColour} />
      </ChipGroup>
      <ChipGroup title="Backgrounds and effects">
        <Chip id="greys" label="Greys" value={GREYS[s.neutral]} dot={light.muted} selected={sel === "greys"} onClick={() => toggle("greys")} />
        <Chip id="gradient" label="Gradient" dot={gradientCss(s)} selected={sel === "gradient"} onClick={() => toggle("gradient")} />
        <Chip id="dark" label="Dark mode" value={DARK_MODES[s.dark]} selected={sel === "dark"} onClick={() => toggle("dark")} />
      </ChipGroup>
    </ThemeCard>
  );
}
