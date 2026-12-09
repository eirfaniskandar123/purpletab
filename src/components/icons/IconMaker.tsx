"use client";

import { AppWindow, Copy, Download, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Seg } from "@/components/theme-builder/controls";
import { ColourField, type Swatch } from "@/components/ui/colour-picker";
import { SelectMenu } from "@/components/ui/select-menu";
import { useCopy } from "@/components/ui-library/Code";
import type { Library } from "@/components/ui-library/useLibrary";
import { downloadBlob } from "@/lib/image/process";
import { searchIcons, type Icon } from "@/lib/icons/library";
import { WEIGHT_LABELS } from "@/lib/icons/phosphor";
import { PHOSPHOR_WEIGHTS, type PhosphorWeight } from "@/lib/icons/phosphor-meta";
import { EXPORT_SIZES, PRESETS, applyPreset, makerSvg, presetOf, svgToPng, type MakerFill, type MakerSettings, type MakerShape, type PresetId } from "@/lib/icons/maker";
import { buildScale } from "@/lib/ui-theme/scale";
import { colorHex, colorNames } from "@/lib/ui-theme/settings";
import { setHandoff } from "@/lib/store/handoff";
import { cn } from "@/lib/utils";
import { IconSvg } from "./shared";

const STARTERS = ["rocket", "shopping-cart", "heart", "camera", "shield-check", "sparkle", "lightning", "leaf", "chat-circle", "map-pin", "music-note", "gift", "coffee", "book-open", "chart-line", "bell"];
const STRIP = [16, 24, 32, 48, 64];

/** An SVG built by makerSvg from checked settings and icon data. */
function Art({ svg, className }: { svg: string; className?: string }) {
  return <span className={cn("block [&>svg]:block [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Range({ label, value, min, max, step, unit = "", onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="w-16 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-primary" />
      <output className="w-11 text-right font-mono text-foreground">
        {value}
        {unit}
      </output>
    </label>
  );
}

function ColorInput({ label, value, onChange, swatches }: { label: string; value: string; onChange: (v: string) => void; swatches?: Swatch[] }) {
  return <ColourField size="sm" hexInput={false} label={label} value={value} onChange={onChange} swatches={swatches} swatchesTitle="Theme colours" />;
}

export function IconMaker({
  icons,
  m,
  setM,
  size,
  setSize,
  lib,
}: {
  icons: Icon[];
  m: MakerSettings;
  setM: (p: Partial<MakerSettings>) => void;
  size: number;
  setSize: (n: number) => void;
  lib: Library;
}) {
  const router = useRouter();
  const themeSwatches: Swatch[] = colorNames(lib.theme.settings).map((c) => ({ name: c, hex: colorHex(lib.theme.settings, c) }));
  const [dark, setDark] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileProblem, setFileProblem] = useState("");
  /** The theme's main colour as the background, a dark shade of it as the gradient's second colour. */
  const applyColours = (primary: string) => setM({ bg1: primary, bg2: buildScale(primary).shades[800] });
  const [find, setFind] = useState("");
  const [problem, setProblem] = useState("");
  const { copied, copy } = useCopy();
  const icon = icons.find((i) => i.base === m.icon || i.legacy?.includes(m.icon)) ?? icons.find((i) => i.base === "rocket") ?? icons[0];
  const preset = presetOf(m);
  const svg = (s: number, file = false) => makerSvg(m, icon.inner, s, { forFile: file });
  const pickList = useMemo(() => (find.trim() ? searchIcons(icons, find) : STARTERS.map((n) => icons.find((i) => i.base === n)).filter((i): i is Icon => !!i)).slice(0, 16), [icons, find]);
  const fileName = `${icon.name}-${size}`;

  const png = async () => {
    setProblem("");
    try {
      return await svgToPng(svg(size, true), size);
    } catch {
      setProblem("This browser couldn't draw the PNG. Download the SVG instead.");
      return null;
    }
  };
  const toIconRefactor = async () => {
    setProblem("");
    try {
      const blob = await svgToPng(svg(512, true), 512);
      setHandoff([new File([blob], `${icon.name}.png`, { type: "image/png" })]);
      router.push("/icon-refactor");
    } catch {
      setProblem("This browser couldn't draw the PNG for Icon Refactor.");
    }
  };

  return (
    <section aria-label="Icon maker" className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:sticky lg:top-20">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-2">
          <Seg
            label="Preview background"
            value={dark ? "dark" : "light"}
            options={[
              ["light", "Light"],
              ["dark", "Dark"],
            ]}
            onChange={(v) => setDark(v === "dark")}
          />
          <span className="truncate text-xs text-muted-foreground">
            {icon.name} · {preset ? PRESETS[preset].label : "Custom"}
          </span>
        </div>
        <div
          className={cn(
            "grid place-items-center bg-size-[20px_20px] bg-position-[0_0,0_10px,10px_-10px,-10px_0] px-4 py-9",
            dark
              ? "bg-[#111015] bg-[linear-gradient(45deg,#1b1a21_25%,transparent_25%),linear-gradient(-45deg,#1b1a21_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1b1a21_75%),linear-gradient(-45deg,transparent_75%,#1b1a21_75%)]"
              : "bg-[#f4f4f5] bg-[linear-gradient(45deg,#e4e4e7_25%,transparent_25%),linear-gradient(-45deg,#e4e4e7_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e4e4e7_75%),linear-gradient(-45deg,transparent_75%,#e4e4e7_75%)]",
          )}
        >
          <Art svg={svg(256)} className="size-[min(256px,60vw)] drop-shadow-[0_18px_30px_rgb(0_0_0/.18)]" />
        </div>
        <div className="grid sm:grid-cols-2">
          {(["light", "dark"] as const).map((bg) => (
            <div key={bg} className={cn("flex flex-wrap items-end justify-center gap-4 px-3 pt-4 pb-2.5", bg === "light" ? "bg-white" : "bg-[#0f0e14]")} aria-label={`Small sizes on ${bg}`}>
              {STRIP.map((s) => (
                <div key={s} className="flex flex-col items-center gap-1">
                  <Art svg={svg(s)} className="shrink-0" />
                  <small className="font-mono text-[10px] text-zinc-500">{s}</small>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="border-t border-border px-3.5 py-2.5 text-[12.5px] text-muted-foreground">Check the small sizes. If the icon blurs at 16px, make it bigger or use a bolder weight.</p>
      </div>

      <div className="min-w-0 rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-2.5 border-b border-border p-4">
          <h3 className="text-[13.5px] font-semibold">Start from</h3>
          <div role="group" aria-label="Start from" className="grid grid-cols-4 gap-2">
            {(Object.keys(PRESETS) as PresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={preset === id}
                onClick={() => setM(applyPreset(m, id))}
                className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl border border-border bg-surface px-1 pt-2.5 pb-2 text-xs font-medium hover:border-primary aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:shadow-[0_0_0_1px_var(--primary)]"
              >
                <Art svg={makerSvg(applyPreset(m, id), icon.inner, 40)} className="size-10" />
                {PRESETS[id].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-b border-border p-4">
          <h3 className="flex items-baseline justify-between gap-2 text-[13.5px] font-semibold">
            Icon <small className="font-mono font-normal text-muted-foreground">{icon.name}</small>
          </h3>
          <label className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder="Find an icon"
              aria-label="Find an icon for the maker"
              autoComplete="off"
              className="h-9 w-full rounded-lg border border-border bg-surface pr-2.5 pl-8 text-[13.5px] focus-visible:border-primary focus-visible:outline-none"
            />
          </label>
          <div role="group" aria-label="Icons to choose from" className="grid grid-cols-8 gap-1">
            {pickList.map((i) => (
              <button
                key={i.name}
                type="button"
                aria-pressed={i.name === icon.name}
                aria-label={i.name}
                title={i.name}
                onClick={() => setM({ icon: i.base! })}
                className="grid aspect-square place-items-center rounded-lg border border-transparent bg-surface hover:border-border aria-pressed:border-primary aria-pressed:bg-accent"
              >
                <IconSvg icon={i} size={18} />
              </button>
            ))}
          </div>
          {find.trim() && pickList.length === 0 && <p className="text-xs text-muted-foreground">No icons match. Try another word.</p>}
          <Range label="Size" value={m.scale} min={30} max={100} step={2} unit="%" onChange={(scale) => setM({ scale })} />
          <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
            <span>Weight</span>
            <Seg<PhosphorWeight> label="Icon weight" full value={m.weight} options={PHOSPHOR_WEIGHTS.map((w) => [w, WEIGHT_LABELS[w]])} onChange={(weight) => setM({ weight })} />
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="w-16 shrink-0">Colour</span>
            <ColorInput swatches={themeSwatches} label="Icon colour" value={m.fg ?? m.bg1} onChange={(fg) => setM({ fg })} />
            {m.fg && (
              <button type="button" className="text-primary underline underline-offset-2" onClick={() => setM({ fg: null })}>
                Same as background
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-b border-border p-4">
          <h3 className="text-[13.5px] font-semibold">Background</h3>
          <Seg<MakerShape>
            label="Background shape"
            full
            value={m.shape}
            options={[
              ["none", "None"],
              ["circle", "Circle"],
              ["rounded", "Rounded"],
              ["squircle", "Squircle"],
              ["square", "Square"],
            ]}
            onChange={(shape) => setM({ shape })}
          />
          {m.shape !== "none" && (
            <Seg<MakerFill>
              label="Background fill"
              full
              value={m.fill}
              options={[
                ["solid", "Solid"],
                ["soft", "Soft"],
                ["gradient", "Gradient"],
              ]}
              onChange={(fill) => setM({ fill })}
            />
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="w-16 shrink-0">Colours</span>
            <ColorInput swatches={themeSwatches} label="Background colour" value={m.bg1} onChange={(bg1) => setM({ bg1 })} />
            {m.fill === "gradient" && m.shape !== "none" && <ColorInput swatches={themeSwatches} label="Second gradient colour" value={m.bg2} onChange={(bg2) => setM({ bg2 })} />}
            <SelectMenu
              label="Take colours from a theme"
              placeholder="Take colours from a theme…"
              size="sm"
              className="min-w-0 flex-1"
              value=""
              onChange={(id) => {
                const t = lib.themes.find((x) => x.id === id);
                if (!t) return;
                if (t.id !== lib.theme.id) lib.setTheme(t.id);
                applyColours(t.settings.colors.primary);
              }}
              items={lib.themes.map((t) => ({ value: t.id, label: t.label, dot: t.settings.colors.primary, meta: t.id === "file" ? "Your ui.css · this tab" : undefined }))}
              actions={[{ label: lib.file ? "Open another ui.css…" : "Open my ui.css…", icon: <Upload aria-hidden="true" />, onSelect: () => fileRef.current?.click() }]}
            />
            <input
              ref={fileRef}
              type="file"
              accept=".css,text/css"
              hidden
              aria-label="Open a ui.css file for the icon colours"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                const r = await lib.openFile(file);
                if ("problem" in r) setFileProblem(r.problem);
                else {
                  setFileProblem("");
                  applyColours(r.settings.colors.primary);
                }
              }}
            />
            {fileProblem && (
              <p role="alert" className="w-full text-xs text-destructive">
                {fileProblem}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 p-4">
          <h3 className="flex items-baseline justify-between gap-2 text-[13.5px] font-semibold">
            Get it <small className="font-mono font-normal text-muted-foreground">{fileName}.png</small>
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="w-16 shrink-0">Export size</span>
            <Seg label="Export size" value={size} options={EXPORT_SIZES.map((s) => [s, String(s)])} onChange={setSize} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                const b = await png();
                if (b) downloadBlob(b, `${fileName}.png`);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground hover:opacity-90"
            >
              <Download className="size-4" aria-hidden="true" /> PNG
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([svg(size, true)], { type: "image/svg+xml" }), `${fileName}.svg`)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:border-primary/60"
            >
              <Download className="size-4" aria-hidden="true" /> SVG
            </button>
            <button
              type="button"
              onClick={() => copy("svg", svg(size, true))}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:border-primary/60"
            >
              <Copy className="size-4" aria-hidden="true" /> {copied ? "Copied" : "Copy SVG"}
            </button>
          </div>
          {problem && (
            <p role="alert" className="text-xs text-destructive">
              {problem}
            </p>
          )}
          <div className="flex gap-2.5 rounded-xl border border-primary/35 bg-accent p-3 text-[13px] text-accent-foreground">
            <AppWindow className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Need a favicon or app icons in every size? <b className="text-foreground">Icon Refactor</b> turns this icon into all of them.{" "}
              <button type="button" onClick={toIconRefactor} className="font-medium text-primary underline underline-offset-2">
                Open it in Icon Refactor
              </button>{" "}
              or{" "}
              <Link href="/icon-refactor" className="text-primary underline underline-offset-2">
                start there
              </Link>
              .
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
