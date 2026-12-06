"use client";

import { Check as CheckIcon, Moon, Star, X } from "lucide-react";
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
  primary: "Main buttons, active items and focus rings.",
  secondary: "Badges, highlights and quieter buttons.",
  success: "Done and good news.",
  warning: "Heads up.",
  danger: "Errors and delete buttons.",
  info: "Neutral notes.",
};
const GREYS = {
  gray: ["Gray", "Plain grey"],
  cool: ["Cool", "A little blue"],
  warm: ["Warm", "A little sand"],
  brand: ["Tinted", "A little of your brand colour"],
} as const;
const DARK_MODES = {
  attribute: ["Bootstrap's switch", "Follows data-bs-theme"],
  device: ["Also the device", "Follows Bootstrap and the device"],
  off: ["Off", "Light only"],
} as const;
const ARROWS: Record<number, string> = { 0: "↑", 45: "↗", 90: "→", 135: "↘", 180: "↓", 225: "↙", 270: "←", 315: "↖" };
const ADD_POOL = ["#db2777", "#0d9488", "#ca8a04", "#9333ea", "#2563eb", "#65a30d", "#ea580c"];
const PRESETS = ["#4f46e5", "#7c3aed", "#2563eb", "#0369a1", "#0d9488", "#16a34a", "#d97706", "#ea580c", "#e11d48", "#be185d", "#475569", "#18181b"];

/** "primary" is called Primary here; your own colours keep their name. */
const nameOf = (c: string) => (c === "primary" ? "Primary" : colorLabel(c));

/** A colour by name ("primary", "primary-800") as a hex code. */
function hexOfRef(s: UiSettings, ref: string): string {
  const name = colorNames(s).find((n) => ref === n || (ref.startsWith(`${n}-`) && SHADES.includes(Number(ref.slice(n.length + 1)) as (typeof SHADES)[number])));
  if (!name) return "#000000";
  const shade = ref.slice(name.length + 1);
  return shade ? buildScale(colorHex(s, name)).shades[Number(shade) as (typeof SHADES)[number]] : colorHex(s, name);
}
const gradientCss = (s: UiSettings) => `linear-gradient(${s.gradient.angle}deg, ${[s.gradient.from, s.gradient.via, s.gradient.to].filter(Boolean).map((r) => hexOfRef(s, r)).join(", ")})`;

/** The theme's own colours, offered as swatches in every colour picker of the step. */
const themeSwatches = (s: UiSettings): Swatch[] => colorNames(s).map((c) => ({ name: c, hex: colorHex(s, c) }));

/** The greys a setting gives, as a few colours side by side. */
const greyStops = (s: UiSettings, neutral: UiSettings["neutral"]) => {
  const l = themeSurfaces({ ...s, neutral }).light;
  return [l.surface, l.border, l.strong, l.muted];
};
const GreyStrip = ({ stops, className }: { stops: string[]; className?: string }) => (
  <span className={cn("flex shrink-0 overflow-hidden rounded-md ring-1 ring-inset ring-black/10", className)} aria-hidden="true">
    {stops.map((c, i) => (
      <i key={i} className="block flex-1" style={{ background: c }} />
    ))}
  </span>
);

/** The big square at the top of the details. */
const Lead = ({ children, background }: { children?: ReactNode; background?: string }) => (
  <span className="grid size-[46px] shrink-0 place-items-center overflow-hidden rounded-[13px] bg-muted text-foreground ring-1 ring-inset ring-white/15" style={background ? { background } : undefined} aria-hidden="true">
    {children}
  </span>
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-[13px] font-medium text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

/** One line about readability: green when it reads well, red with a fix when it doesn't. */
function ReadBox({ c, onFix }: { c: Check; onFix?: () => void }) {
  const ok = c.ratio >= 4.5;
  const what = c.label.startsWith("Text on") ? `${c.fg === "#ffffff" ? "White" : "Dark"} text on this colour` : c.label === "Grey helper text" ? "Grey helper text on the page" : "Links in this colour on the page";
  return (
    <li className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2.5 text-[13.5px]", ok ? "border-success/30 bg-success/10" : "border-destructive/30 bg-destructive/10")}>
      <span className="flex min-w-0 flex-1 items-start gap-2">
        {ok ? <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />}
        <span>
          {what} is {ok ? "easy" : "hard"} to read ({c.ratio.toFixed(1)} to 1).
        </span>
      </span>
      {!ok && onFix && (
        <button type="button" onClick={onFix} className="h-7 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium hover:bg-muted">
          Use a darker shade
        </button>
      )}
    </li>
  );
}

/** Every shade from 50 to 950 in one strip. */
function Shades({ hex, name }: { hex: string; name: string }) {
  const scale = useMemo(() => buildScale(hex), [hex]);
  return (
    <Section title="Shades, made from it">
      <div className="flex overflow-hidden rounded-lg ring-1 ring-inset ring-black/10">
        {SHADES.map((sh) => {
          const h = scale.shades[sh];
          return (
            <span key={sh} title={`${name}-${sh} ${h}`} className="grid h-[34px] flex-1 place-items-center text-[9px] font-semibold" style={{ background: h, color: contrast(h, "#ffffff") >= contrast(h, "#111111") ? "#fff" : "#111" }}>
              {sh}
            </span>
          );
        })}
      </div>
    </Section>
  );
}

/** The name of a colour of your own, as the title of its details. A name that can't be used yet stays as you type it. */
function ExtraName({ index, b }: { index: number; b: Builder }) {
  const list = b.settings.extraColors;
  const c = list[index];
  const [draft, setDraft] = useState<string | null>(null);
  const others = list.filter((_, j) => j !== index).map((x) => x.name);
  const problem = draft !== null ? colorNameProblem(draft, others) : null;
  return (
    <div className="flex flex-col gap-1">
      <input
        data-details-title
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
        className={cn("h-8 max-w-[200px] rounded-lg border border-border bg-card px-2.5 font-mono text-[15px] outline-none focus:border-ring", problem && "border-destructive focus:border-destructive")}
      />
      {problem && (
        <p id="extra-colour-problem" role="alert" className="text-xs text-destructive">
          {problem} Until then it stays “{c.name}”.
        </p>
      )}
    </div>
  );
}

/** The details of one colour: presets, an exact code, whether text on it reads well, and its shades. */
function ColourDetails({ b, name, extraIndex, onGone }: { b: Builder; name: string; extraIndex: number | null; onGone: () => void }) {
  const s = b.settings;
  const hex = colorHex(s, name);
  const checks = useMemo(() => readability(s).filter((c) => c.fix === name), [s, name]);
  const set = (h: string) => b.update(withColor(s, name, h));
  const builtIn = extraIndex === null ? (name as UiColor) : null;
  const changed = builtIn !== null && hex.toLowerCase() !== DEFAULT_UI.colors[builtIn].toLowerCase();
  return (
    <>
      <Section title="Pick a colour">
        <div role="group" aria-label={`${nameOf(name)} presets`} className="flex flex-wrap gap-2">
          {PRESETS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => set(c)}
              aria-label={c}
              aria-pressed={c === hex.toLowerCase()}
              className={cn("size-[34px] rounded-[10px] border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", c === hex.toLowerCase() ? "border-foreground" : "border-transparent hover:border-foreground/40")}
              style={{ background: c }}
            />
          ))}
        </div>
      </Section>
      <Section title="Or type an exact colour">
        <div className="flex flex-wrap items-center gap-3">
          <ColourField value={hex} onChange={set} label={`${nameOf(name)} colour`} swatches={themeSwatches(s)} />
          {changed && (
            <button type="button" onClick={() => set(DEFAULT_UI.colors[builtIn])} className="text-[13px] text-primary underline underline-offset-2">
              Back to default
            </button>
          )}
        </div>
      </Section>
      <ul className="flex flex-col gap-2" aria-label="Can people read it?">
        {checks.map((c) => (
          <ReadBox key={c.label} c={c} onFix={() => set(darkerShade(hex))} />
        ))}
      </ul>
      <Shades hex={hex} name={name} />
      {extraIndex !== null && (
        <div className="flex flex-wrap gap-2">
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
            className="h-8 rounded-lg border border-destructive/40 px-3 text-[13px] font-medium text-destructive hover:bg-destructive/10"
          >
            Remove this colour
          </button>
        </div>
      )}
    </>
  );
}

/** One option in a list: a sample, a name and what it does. */
function Choice({ selected, onClick, lead, title, desc }: { selected: boolean; onClick: () => void; lead?: ReactNode; title: string; desc: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-card hover:border-primary/45")}
    >
      {lead}
      <span className="flex min-w-0 flex-col">
        <b className="text-[15px] font-semibold">{title}</b>
        <span className="text-[13px] text-muted-foreground">{desc}</span>
      </span>
    </button>
  );
}

/** The theme gradient (ui-bg-gradient, ui-text-gradient): from, an optional middle, to, and a direction. */
function GradientControls({ b }: { b: Builder }) {
  const s = b.settings;
  const g = s.gradient;
  const groups = colorNames(s).map((n) => ({
    label: nameOf(n),
    items: [{ value: n, label: nameOf(n), dot: colorHex(s, n) }, ...SHADES.map((sh) => ({ value: `${n}-${sh}`, label: `${nameOf(n)} ${sh}`, dot: hexOfRef(s, `${n}-${sh}`) }))],
  }));
  const set = (part: Partial<typeof g>) => b.update({ gradient: { ...g, ...part } });
  return (
    <>
      <div className="flex h-16 items-center justify-center rounded-xl text-lg font-semibold text-white ring-1 ring-white/10" style={{ backgroundImage: gradientCss(s) }} role="img" aria-label="Your theme gradient">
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

/** Greys, with the two readability checks that depend on them. */
function GreysDetails({ b }: { b: Builder }) {
  const s = b.settings;
  const checks = useMemo(() => readability(s).filter((c) => c.label === "Grey helper text" || c.label === "Brand links on the background"), [s]);
  return (
    <>
      <div role="group" aria-label="Greys" className="flex flex-col gap-2">
        {(Object.keys(GREYS) as (keyof typeof GREYS)[]).map((k) => (
          <Choice key={k} selected={s.neutral === k} onClick={() => b.update({ neutral: k })} lead={<GreyStrip stops={greyStops(s, k)} className="h-6 w-[70px]" />} title={GREYS[k][0]} desc={GREYS[k][1]} />
        ))}
      </div>
      <ul className="flex flex-col gap-2" aria-label="Can people read it?">
        {checks.map((c) => (
          <ReadBox key={c.label} c={c} onFix={c.fix ? () => b.update(withColor(s, c.fix!, darkerShade(colorHex(s, c.fix!)))) : undefined} />
        ))}
      </ul>
    </>
  );
}

function DarkDetails({ b }: { b: Builder }) {
  const s = b.settings;
  return (
    <>
      <div role="group" aria-label="Dark mode" className="flex flex-col gap-2">
        {(Object.keys(DARK_MODES) as (keyof typeof DARK_MODES)[]).map((k) => (
          <Choice key={k} selected={s.dark === k} onClick={() => b.update({ dark: k })} title={DARK_MODES[k][0]} desc={DARK_MODES[k][1]} />
        ))}
      </div>
      <Hint>
        {s.dark === "attribute"
          ? 'Components turn dark inside data-bs-theme="dark", the switch Bootstrap uses. A light page stays light, even on a computer set to dark mode.'
          : s.dark === "device"
            ? 'Also dark when the device is set to dark mode, unless the page says data-bs-theme="light".'
            : "Components always stay light."}
      </Hint>
    </>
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
      details = {
        key: sel,
        title: <ExtraName key={extraIndex} index={extraIndex} b={b} />,
        sub: "A colour you added. It gets its own shades, buttons and badges.",
        lead: <Lead background={c.hex} />,
        body: <ColourDetails b={b} name={c.name} extraIndex={extraIndex} onGone={() => setPicked(null)} />,
      };
    } else if (sel === "greys") details = { key: sel, title: "Greys", sub: "Backgrounds, borders and lines.", lead: <GreyStrip stops={greyStops(s, s.neutral)} className="size-[46px] !rounded-[13px]" />, body: <GreysDetails b={b} /> };
    else if (sel === "gradient") details = { key: sel, title: "Gradient", sub: "For heroes, headers and gradient text.", lead: <Lead background={gradientCss(s)} />, body: <GradientControls b={b} /> };
    else if (sel === "dark") details = { key: sel, title: "Dark mode", sub: "Your colours get a dark version, made for you.", lead: <Lead><Moon className="size-5" /></Lead>, body: <DarkDetails b={b} /> };
    else details = { key: sel, title: nameOf(sel), sub: NOTES[sel as UiColor], lead: <Lead background={colorHex(s, sel)} />, body: <ColourDetails b={b} name={sel} extraIndex={null} onGone={() => setPicked(null)} /> };
  }

  const chip = (c: UiColor) => <Chip key={c} id={c} label={nameOf(c)} dot={s.colors[c]} selected={sel === c} onClick={() => toggle(c)} />;
  return (
    <ThemeCard label="Colour" left={left} details={details} onClose={() => setPicked(null)}>
      <p className="text-sm text-muted-foreground">Click a colour to change it. The preview updates as you go.</p>
      <ChipGroup title="Main colours" note="Primary and secondary">
        {MAIN.map(chip)}
      </ChipGroup>
      <ChipGroup title="Status colours" note="For success, warning, danger and info">
        {STATUS.map(chip)}
      </ChipGroup>
      <ChipGroup title="Greys and gradient" note="Backgrounds, borders and effects">
        <Chip id="greys" label="Greys" dot={`linear-gradient(90deg, ${greyStops(s, s.neutral).join(", ")})`} selected={sel === "greys"} onClick={() => toggle("greys")} />
        <Chip id="gradient" label="Gradient" dot={gradientCss(s)} selected={sel === "gradient"} onClick={() => toggle("gradient")} />
      </ChipGroup>
      <ChipGroup title="Additional colours" note={s.extraColors.length ? "Yours, on top of the defaults" : "Nothing added yet"} accent>
        {s.extraColors.map((c, i) => (
          <Chip key={i} id={`x:${i}`} label={c.name} dot={c.hex} selected={sel === `x:${i}`} onClick={() => toggle(`x:${i}`)} />
        ))}
        <Chip id="add" add label={s.extraColors.length >= MAX_EXTRA_COLORS ? `Up to ${MAX_EXTRA_COLORS} colours` : "Add new colour"} disabled={s.extraColors.length >= MAX_EXTRA_COLORS} onClick={addColour} />
      </ChipGroup>
      <ChipGroup title="Dark mode" note="How people switch to it">
        <Chip id="dark" label="Dark mode" value={DARK_MODES[s.dark][0]} lead={<Moon className="size-4" aria-hidden="true" />} selected={sel === "dark"} onClick={() => toggle("dark")} />
      </ChipGroup>
    </ThemeCard>
  );
}
