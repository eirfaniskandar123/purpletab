"use client";

import { ChevronRight, Download, FileCode, FileUp, FolderOpen, LayoutTemplate, MonitorSmartphone, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { SelectMenu } from "@/components/ui/select-menu";
import { CodeBox, CopyButton } from "@/components/ui-library/Code";
import { ScriptSetup } from "@/components/ui-library/ScriptSetup";
import { downloadBlob } from "@/lib/image/process";
import { MAX_FILE_BYTES, readStartFile } from "@/lib/ui-theme/builder";
import { chartsSize, uiCss } from "@/lib/ui-theme/css";
import { dataTablesSize } from "@/lib/ui-theme/tables";
import { DEFAULT_THEME, STARTER_THEMES, showInLibrary } from "@/lib/ui-theme/library";
import {
  ALL_UTILITIES,
  BREAKPOINTS,
  BREAKPOINT_NAMES,
  LOOKS,
  UI_FONTS,
  colorHex,
  colorNames,
  fontLabel,
  fontStack,
  withLook,
  type Breakpoints,
  type LookId,
  type UiFontId,
  type UtilityGroup,
  UTILITY_GROUPS,
} from "@/lib/ui-theme/settings";
import { cn } from "@/lib/utils";
import { Group, Hint, Seg, StepHead, Sub } from "./controls";
import { FontUpload, usePageFont } from "./FontUpload";
import type { Builder } from "./useBuilder";

export type StartChoice = "bootstrap" | "template" | "own" | "none" | "open";

/* ---------- 1. Start ---------- */

const CHOICES: [StartChoice, string, string, typeof FileUp][] = [
  ["bootstrap", "Bootstrap", "Laravel Blade or plain HTML.", LayoutTemplate],
  ["template", "A Bootstrap template", "Upload its CSS. We read its colours, font and corners.", FileUp],
  ["own", "My own CSS", "Upload it. We find your brand colour and corners.", FileCode],
  ["none", "Nothing yet", "Start from the default look.", Sparkles],
  ["open", "Open my ui.css", "Or a purpletab-theme.json from Theme Studio.", FolderOpen],
];

export function StartStep({ b, choice, setChoice }: { b: Builder; choice: StartChoice; setChoice: (c: StartChoice) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const wantsFile = choice === "template" || choice === "own" || choice === "open";
  const pick = (c: StartChoice) => {
    setChoice(c);
    setMsg(null);
  };
  const read = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) return setMsg({ ok: false, text: "That file is too big to be a theme file." });
    const text = await file.text();
    const r = readStartFile(choice as "template" | "own" | "open", file.name, text, b.settings);
    if ("error" in r) return setMsg({ ok: false, text: r.error });
    b.replace(r.settings, choice !== "open");
    setMsg({ ok: true, text: r.summary });
  };
  return (
    <>
      <StepHead title="What do you have?" text="Start from Bootstrap, or read the colours and corners from files you already have. You can change everything later." />
      <Group title="Start from">
        <div role="group" aria-label="What do you have" className="grid gap-2 sm:grid-cols-2">
          {CHOICES.map(([id, title, text, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={choice === id}
              onClick={() => pick(id)}
              className={cn(
                "flex flex-col gap-0.5 rounded-xl border p-3 text-left transition",
                choice === id ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-surface hover:border-primary/50",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Icon className="size-4 text-primary" aria-hidden="true" />
                {title}
              </span>
              <span className="text-xs text-muted-foreground">{text}</span>
            </button>
          ))}
        </div>
        {wantsFile && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-primary/50 bg-accent/40 p-4 text-center text-sm">
            <FileUp className="size-5 text-primary" aria-hidden="true" />
            <span className="text-muted-foreground">
              {choice === "open" ? "Choose your ui.css or purpletab-theme.json" : choice === "template" ? "Choose the template's main CSS file, like assets/css/styles.css" : "Choose the CSS file your pages use"}. It&apos;s read in your browser and never uploaded.
            </span>
            <button type="button" onClick={() => fileRef.current?.click()} className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:border-primary/60">
              Choose a file
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              aria-label={choice === "open" ? "Open a ui.css or purpletab-theme.json" : "Choose a CSS file"}
              accept={choice === "open" ? ".css,.json,text/css,application/json" : ".css,text/css"}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void read(f);
              }}
            />
            {msg && (
              <p role={msg.ok ? "status" : "alert"} className={cn("text-xs", msg.ok ? "text-success" : "text-destructive")}>
                {msg.text}
              </p>
            )}
          </div>
        )}
      </Group>
      <Group title="Or start from a ready-made theme" note="you can change everything after">
        <div className="flex flex-wrap gap-2">
          {[DEFAULT_THEME, ...STARTER_THEMES].map((t) => (
            <button key={t.id} type="button" onClick={() => b.replace(t.settings)} className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-surface pl-1.5 pr-3 text-xs font-medium hover:border-primary/60">
              <span className="size-5 rounded-full ring-1 ring-white/20" style={{ background: t.settings.colors.primary }} aria-hidden="true" />
              {t.id === "default" ? "Default" : t.label}
            </button>
          ))}
        </div>
      </Group>
    </>
  );
}

/* ---------- 3. Text ---------- */

export function TextStep({ b }: { b: Builder }) {
  const s = b.settings;
  const stack = fontStack(s) ?? "var(--font-sans, ui-sans-serif, system-ui, sans-serif)";
  usePageFont(s.font === "custom" ? b.fontFiles : null);
  const sizes: [string, number, string][] = [
    ["xs", 0.8, "Helper text"],
    ["sm", 0.875, "Labels and badges"],
    ["base", 1, "Body text and fields"],
    ["lg", 1.125, "Card titles"],
    ["2xl", 1.75, "Page titles"],
  ];
  return (
    <>
      <StepHead title="Text" text="One font for the whole interface. Sizes grow from your base size." />
      <Group title="Font">
        <SelectMenu
          label="Font"
          value={s.font}
          onChange={(font) => b.update({ font })}
          className="w-full sm:w-72"
          items={(Object.keys(UI_FONTS) as UiFontId[])
            .filter((id) => id !== "custom" || s.customFont)
            .map((id) =>
              id === "custom" && s.customFont
                ? { value: id, label: `${s.customFont.family} (your font)`, meta: `${s.customFont.faces.length} file${s.customFont.faces.length === 1 ? "" : "s"}` }
                : { value: id, label: UI_FONTS[id].label, font: fontStack({ ...s, font: id }) ?? undefined },
            )}
        />
        <FontUpload b={b} />
        <Hint>
          {s.font === "inherit"
            ? "Components use whatever font your page already has, and nothing is downloaded."
            : s.font === "custom"
              ? "Your font's files stay on your computer. ui.css loads them from a fonts folder next to it; the last step shows where they go."
              : UI_FONTS[s.font].google
                ? "The file loads the font from Google Fonts with one @import at the top."
                : "Uses the device's own font, so nothing is downloaded."}
        </Hint>
      </Group>
      <Group title="Sizes">
        <Sub label="Base size">
          <Seg label="Base size" full value={s.base} options={[[14, "14px"], [15, "15px"], [16, "16px"]]} onChange={(base) => b.update({ base })} />
        </Sub>
        <Sub label="Heading weight">
          <Seg label="Heading weight" full value={s.headWeight} options={[[600, "Semibold"], [700, "Bold"], [800, "Extra bold"]]} onChange={(headWeight) => b.update({ headWeight })} />
        </Sub>
        <div className="flex flex-col gap-1 overflow-hidden rounded-xl bg-white p-3 text-zinc-900" style={{ fontFamily: stack }}>
          {sizes.map(([k, f, t]) => (
            <div key={k} className="flex items-baseline gap-3 whitespace-nowrap">
              <span className="w-20 shrink-0 font-mono text-[11px] text-zinc-500">
                {k} · {Math.round(s.base * f)}px
              </span>
              <span style={{ fontSize: s.base * f, fontWeight: f >= 1.125 ? s.headWeight : 400 }}>{t}</span>
            </div>
          ))}
        </div>
      </Group>
    </>
  );
}

/* ---------- 4. Shape ---------- */

function BreakpointsBox({ b }: { b: Builder }) {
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
  return (
    <details className="group rounded-xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13.5px] font-semibold">
        <ChevronRight className="size-4 text-muted-foreground transition group-open:rotate-90" aria-hidden="true" />
        <MonitorSmartphone className="size-4 text-muted-foreground" aria-hidden="true" />
        Screen sizes for sm: md: lg:
        <span className="ml-auto text-xs font-normal capitalize text-muted-foreground">{s.breakpointPreset}</span>
      </summary>
      <div className="flex flex-col gap-3 px-3 pb-3">
        <Hint>
          A class like <code>md:ui-btn-lg</code> switches on at the <b>md</b> width and wider. Keep Bootstrap&apos;s widths so components change at the same widths as your grid, unless your template changed them.
        </Hint>
        <Seg
          label="Screen sizes"
          full
          value={s.breakpointPreset}
          options={[["bootstrap", "Match Bootstrap"], ["custom", "Custom"]]}
          onChange={(p) => {
            setDraft({});
            setProblem("");
            b.update(p === "custom" ? { breakpointPreset: "custom", breakpoints: s.breakpoints } : { breakpointPreset: p, breakpoints: { ...BREAKPOINTS[p] } });
          }}
        />
        <div className="grid grid-cols-5 gap-1.5">
          {BREAKPOINT_NAMES.map((k) => (
            <label key={k} className="flex flex-col gap-1 font-mono text-xs font-semibold">
              {k}
              <input
                inputMode="numeric"
                aria-label={`${k} width in pixels`}
                disabled={s.breakpointPreset !== "custom"}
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
      </div>
    </details>
  );
}

export function ShapeStep({ b }: { b: Builder }) {
  const s = b.settings;
  const L = LOOKS[s.look];
  const changed = s.radius !== L.radius || s.border !== L.border || s.shadow !== L.shadow || s.density !== L.density;
  return (
    <>
      <StepHead title="Shape" text="Choose a look, then fine-tune it. Screen sizes are at the bottom." />
      <Group title="Look" note={changed ? `based on ${L.label}, changed` : undefined}>
        <div role="group" aria-label="Look" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(LOOKS) as LookId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={s.look === id}
              onClick={() => b.replace(withLook(s, id))}
              className={cn("flex flex-col items-center gap-2 rounded-xl border px-2 py-3 text-xs font-semibold", s.look === id ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-surface hover:border-primary/50")}
            >
              <span
                className="h-5 w-14 bg-primary"
                style={{ borderRadius: LOOKS[id].radius, border: LOOKS[id].border > 1 ? "2px solid #fff" : undefined, boxShadow: id === "bold" ? "3px 3px 0 #fff" : id === "soft" ? "0 6px 12px -4px var(--glow)" : undefined }}
                aria-hidden="true"
              />
              {LOOKS[id].label}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Details">
        <Sub label={`Corners · ${s.radius}px`}>
          <input type="range" min={0} max={24} value={s.radius} onChange={(e) => b.update({ radius: Number(e.target.value) })} aria-label="Corner size in pixels" className="accent-primary" />
        </Sub>
        <Sub label="Borders">
          <Seg label="Borders" full value={s.border} options={[[0, "None"], [1, "Thin"], [2, "Thick"], [3, "Heavy"]]} onChange={(border) => b.update({ border })} />
        </Sub>
        <Sub label="Shadows">
          <Seg label="Shadows" full value={s.shadow} options={[["none", "None"], ["subtle", "Subtle"], ["raised", "Raised"], ["offset", "Offset"]]} onChange={(shadow) => b.update({ shadow })} />
        </Sub>
        <Sub label="Spacing">
          <Seg label="Spacing" full value={s.density} options={[["compact", "Compact"], ["comfy", "Comfortable"], ["roomy", "Roomy"]]} onChange={(density) => b.update({ density })} />
        </Sub>
      </Group>
      <Group title="Screen sizes">
        <BreakpointsBox b={b} />
      </Group>
    </>
  );
}

/* ---------- 5. States and motion ---------- */

export function StatesStep({ b }: { b: Builder }) {
  const s = b.settings;
  return (
    <>
      <StepHead title="States and motion" text="How components react to the mouse, the keyboard and taps. The preview shows every state side by side." />
      <Group title="Hover" note="how much darker on hover">
        <Seg label="Hover" full value={s.hover} options={[["subtle", "Subtle"], ["medium", "Medium"], ["strong", "Strong"]]} onChange={(hover) => b.update({ hover })} />
      </Group>
      <Group title="Focus ring" note="shows for keyboard users only">
        <Sub label="Width">
          <Seg label="Ring width" value={s.ring.width} options={[[1, "1px"], [2, "2px"], [3, "3px"], [4, "4px"]]} onChange={(width) => b.update({ ring: { ...s.ring, width } })} />
        </Sub>
        <Sub label="Colour">
          <Seg label="Ring colour" value={s.ring.color} options={[["brand", "Brand"], ["match", "Same as the button"], ["text", "Text colour"]]} onChange={(color) => b.update({ ring: { ...s.ring, color } })} />
        </Sub>
        <Sub label="Gap">
          <Seg label="Ring gap" value={s.ring.gap} options={[[0, "None"], [2, "2px"], [4, "4px"]]} onChange={(gap) => b.update({ ring: { ...s.ring, gap } })} />
        </Sub>
      </Group>
      <Group title="Pressed and disabled">
        <Sub label="Pressed: buttons shrink a little">
          <Seg label="Pressed" full value={s.press} options={[["none", "None"], ["slight", "Slight"], ["deep", "Deep"]]} onChange={(press) => b.update({ press })} />
        </Sub>
        <Sub label="Disabled: how faded">
          <Seg label="Disabled" full value={s.disabled} options={[[40, "Very faded"], [55, "Faded"], [70, "A little"]]} onChange={(disabled) => b.update({ disabled })} />
        </Sub>
      </Group>
      <Group title="Motion">
        <Seg label="Motion" full value={s.motion} options={[["off", "Off"], ["subtle", "Subtle"], ["lively", "Lively"]]} onChange={(motion) => b.update({ motion })} />
        <Hint>
          {s.motion === "off" ? "Nothing moves. Colours still change on hover and focus." : s.motion === "subtle" ? "Quick fades and small movements. Good for most apps." : "Springy presses, and cards and messages that settle into place."} When the device asks for less motion, motion
          always turns off.
        </Hint>
      </Group>
    </>
  );
}

/* ---------- 6. Get file ---------- */

const LINK = `<link rel="stylesheet" href="{{ asset('css/ui.css') }}">`;

/** Where the font files go, and ui.css with them as one ZIP. */
function FontFilesStep({ b, css }: { b: Builder; css: string }) {
  const cf = b.settings.customFont!;
  const files = b.fontFiles;
  const dir = "public/css/fonts";
  const [busy, setBusy] = useState(false);
  const zip = async () => {
    if (!files) return;
    setBusy(true);
    try {
      const { default: JSZip } = await import("jszip");
      const z = new JSZip();
      z.file("ui.css", css);
      for (const f of files.faces) z.file(`fonts/${f.file}`, f.data);
      downloadBlob(await z.generateAsync({ type: "blob" }), "ui-css-with-fonts.zip");
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-col gap-2">
      <span className="text-sm font-medium">2. Save your font files in a fonts folder next to ui.css, in {dir}.</span>
      <CodeBox title={`${dir}/`} code={cf.faces.map((f) => f.file).join("\n")} copyLabel="Copy the font file names" />
      {files ? (
        <button type="button" onClick={zip} disabled={busy} className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-border bg-surface px-3.5 text-sm font-medium hover:border-primary/60 disabled:opacity-60">
          <Download className="size-4" aria-hidden="true" /> {busy ? "Making the ZIP…" : "Download ui.css with the fonts (ZIP)"}
        </button>
      ) : (
        <Hint>The font files aren&apos;t in this browser, so they can&apos;t go in a ZIP. Use the copies you have, or add them again in the Text step.</Hint>
      )}
      <Hint>
        ui.css finds them at <code>fonts/…</code>, next to itself. Keep the file names as they are.
      </Hint>
    </li>
  );
}

const UTILITY_INFO: Record<UtilityGroup, [string, string, UtilityGroup | null]> = {
  colors: ["Colour utilities", "ui-bg-indigo-500, ui-text-rose-700, ui-border-primary-300 …", null],
  text: ["Text sizes and weights", "ui-text-xs to ui-text-5xl, ui-font-semibold", null],
  shape: ["Corners, shadows and borders", "ui-rounded-2xl, ui-shadow-lg, ui-border", null],
  screens: ["Screen-size versions", "md:ui-text-2xl, lg:ui-shadow-lg … for text, corners and shadows", null],
  states: ["Hover and focus versions", "hover:ui-bg-primary-600, focus:ui-border-success-500", "colors"],
  gradients: ["Gradient building blocks", "ui-bg-linear-to-r ui-from-primary ui-to-rose-500, ui-bg-radial, ui-from-10%", null],
};

/** Which utility groups go in the file, with what each one adds. */
function UtilityChoices({ b }: { b: Builder }) {
  const s = b.settings;
  const U = s.utilities;
  // What each group adds to this theme's file: the file with it, minus the file without it.
  const sizes = useMemo(() => {
    const full = uiCss({ ...s, utilities: { ...ALL_UTILITIES } }).length;
    return Object.fromEntries(UTILITY_GROUPS.map((g) => [g, full - uiCss({ ...s, utilities: { ...ALL_UTILITIES, [g]: false, ...(g === "colors" ? { states: false } : {}) } }).length])) as Record<UtilityGroup, number>;
  }, [s]);
  const kb = (n: number) => `${Math.max(0.1, n / 1024).toFixed(1)} KB`;
  return (
    <Group title="Utilities">
      <>
          <Hint>
            Classes for the styling Bootstrap doesn&apos;t have, named like Tailwind&apos;s.{" "}
            <Link href="/components/utilities" className="text-primary underline underline-offset-2">
              See them all
            </Link>
            . Leave out what you won&apos;t use to keep the file small.
          </Hint>
          <ul className="flex flex-col gap-1">
            {UTILITY_GROUPS.map((g) => {
              const [label, example, needs] = UTILITY_INFO[g];
              const blocked = (needs && !U[needs]) || (g === "screens" && !U.text && !U.shape);
              return (
                <li key={g}>
                  <label className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted", blocked && "cursor-not-allowed opacity-60")}>
                    <input type="checkbox" className="mt-1 accent-primary" checked={U[g] && !blocked} disabled={!!blocked} onChange={(e) => b.update({ utilities: { ...U, [g]: e.target.checked } })} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium">{label}</span>
                      <span className="block font-mono text-[11.5px] text-muted-foreground">{blocked ? (g === "states" ? "Needs the colour utilities" : "Needs text or corners") : example}</span>
                    </span>
                    <span className="pt-0.5 font-mono text-xs text-muted-foreground">+{kb(sizes[g])}</span>
                  </label>
                </li>
              );
            })}
          </ul>
      </>
    </Group>
  );
}

/** Charts in ui.css: on by default, with what they add. */
function ChartChoice({ b }: { b: Builder }) {
  const s = b.settings;
  const size = useMemo(() => chartsSize(s), [s]);
  return (
    <Group title="Charts">
      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
        <input type="checkbox" className="mt-1 accent-primary" checked={s.charts} onChange={(e) => b.update({ charts: e.target.checked })} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-medium">Charts and chart colours</span>
          <span className="block text-[11.5px] text-muted-foreground">
            Line, column and bar charts, segmented bar, meter list, sparkline.{" "}
            <Link href="/components/line-chart" className="text-primary underline underline-offset-2">
              See them
            </Link>
          </span>
        </span>
        <span className="pt-0.5 font-mono text-xs text-muted-foreground">+{(size / 1024).toFixed(1)} KB</span>
      </label>
    </Group>
  );
}

/** The DataTables look: on by default, and only inside .ui-datatables, so it costs nothing but size. */
function DataTablesChoice({ b }: { b: Builder }) {
  const s = b.settings;
  return (
    <Group title="DataTables">
      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
        <input type="checkbox" className="mt-1 accent-primary" checked={s.datatables} onChange={(e) => b.update({ datatables: e.target.checked })} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-medium">DataTables look</span>
          <span className="block text-[11.5px] text-muted-foreground">
            For pages that use the DataTables jQuery plugin, inside .ui-datatables.{" "}
            <Link href="/components/datatables" className="text-primary underline underline-offset-2">
              See it
            </Link>
          </span>
        </span>
        <span className="pt-0.5 font-mono text-xs text-muted-foreground">+{(dataTablesSize() / 1024).toFixed(1)} KB</span>
      </label>
    </Group>
  );
}

export function GetFileStep({ b, goStep }: { b: Builder; goStep: (n: number) => void }) {
  const s = b.settings;
  const css = useMemo(() => uiCss(s), [s]);
  // With an uploaded font, saving its files is one more step.
  const n = (k: number) => (s.font === "custom" && s.customFont ? k + 1 : k);
  const [unfold, setUnfold] = useState(false);
  const rows: [string, React.ReactNode, number][] = [
    [
      "Colours",
      <span key="c" className="flex flex-wrap items-center gap-1">
        {colorNames(s).map((c) => (
          <span key={c} className="size-3.5 rounded ring-1 ring-white/20" style={{ background: colorHex(s, c) }} aria-hidden="true" />
        ))}
        <span className="ml-1 font-mono text-xs">{s.colors.primary}</span>
      </span>,
      1,
    ],
    ["Text", `${fontLabel(s)}, ${s.base}px`, 2],
    ["Shape", `${LOOKS[s.look].label}, ${s.radius}px corners`, 3],
    ["Screens", `md ${s.breakpoints.md}px, lg ${s.breakpoints.lg}px`, 3],
    ["States", `${s.hover} hover, ${s.ring.width}px ring, ${s.motion === "off" ? "no" : s.motion} motion`, 4],
  ];
  return (
    <>
      <StepHead title="Get your file" text="One file, one line to add. Your component code never changes when you update the theme." />
      <Group title="Your theme">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-xl border border-border bg-surface p-3 text-[13px]">
          {rows.map(([k, v, step]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="m-0 min-w-0">{v}</dd>
              <button type="button" onClick={() => goStep(step)} className="text-xs text-primary underline underline-offset-2" aria-label={`Change ${k.toLowerCase()}`}>
                Change
              </button>
            </div>
          ))}
        </dl>
      </Group>
      <Group title="Add it to your project">
        <ol className="flex flex-col gap-4">
          <li className="flex flex-col gap-2">
            <span className="text-sm font-medium">1. Save ui.css in public/css (Laravel), or next to your other CSS.</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadBlob(new Blob([css], { type: "text/css" }), "ui.css")}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <Download className="size-4" aria-hidden="true" /> Download ui.css
              </button>
              <CopyButton text={css} label="Copy the whole ui.css" className="h-9 px-3" />
            </div>
          </li>
          {s.font === "custom" && s.customFont && <FontFilesStep b={b} css={css} />}
          <li className="flex flex-col gap-2">
            <span className="text-sm font-medium">{n(2)}. Add one line after Bootstrap, in your layout.</span>
            <div className="flex items-center gap-2 overflow-hidden rounded-lg border border-border bg-surface px-3 py-1.5">
              <code className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere font-mono text-[12.5px] text-zinc-300">{LINK}</code>
              <CopyButton text={LINK} label="Copy the ui.css line" />
            </div>
          </li>
          <li className="flex flex-col gap-2">
            <span className="text-sm font-medium">{n(3)}. For select menus, colour fields and charts, add ui.js once too. It&apos;s the same for every theme.</span>
            <ScriptSetup compact />
          </li>
          <li className="flex flex-col gap-2">
            <span className="text-sm font-medium">{n(4)}. Copy components. The library shows every one in this theme.</span>
            <Link
              href="/components"
              onClick={() => showInLibrary(b.settings, b.id)}
              className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium hover:border-primary/60"
            >
              Open the component library in this theme
            </Link>
          </li>
        </ol>
        <Hint>
          <b>To change it later:</b> on the first step choose <b>Open my ui.css</b> and pick the file. Your settings are saved inside it. Then replace the file.
        </Hint>
      </Group>
      <UtilityChoices b={b} />
      <ChartChoice b={b} />
      <DataTablesChoice b={b} />
      <Group title="Inside the file" note={`${(css.length / 1024).toFixed(0)} KB`}>
        <div className={cn("relative", !unfold && "max-h-64 overflow-hidden")}>
          <CodeBox title="ui.css" code={css} copyLabel="Copy ui.css" />
          {!unfold && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-card to-transparent" />}
        </div>
        <button type="button" onClick={() => setUnfold((u) => !u)} className="text-xs text-primary underline underline-offset-2">
          {unfold ? "Show less" : "Show the whole file"}
        </button>
      </Group>
    </>
  );
}
