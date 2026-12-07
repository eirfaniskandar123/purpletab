"use client";

import { Download, Monitor, Smartphone, Tablet } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BootstrapFrame, type PreviewFont } from "@/components/ui-library/BootstrapFrame";
import { CodeBox, CopyButton } from "@/components/ui-library/Code";
import { DEVICE_WIDTHS, DeviceFrame, type Device } from "@/components/ui-library/DeviceFrame";
import { downloadBlob } from "@/lib/image/process";
import { SAMPLE_SCREEN, STATES_SCREEN } from "@/lib/ui-theme/builder";
import { uiCss } from "@/lib/ui-theme/css";
import { EXPORT_MINIFIED_KEY, cssLine, cssName, exportCss, sizeLabel, starterLayout } from "@/lib/ui-theme/export-files";
import { forcedStatesCss, showInLibrary } from "@/lib/ui-theme/library";
import { minifyCss } from "@/lib/ui-theme/minify";
import { scriptFor } from "@/lib/ui-theme/parts";
import { ALL_UTILITIES, LOOKS, UTILITY_GROUPS, colorHex, colorNames, fontLabel, type UtilityGroup } from "@/lib/ui-theme/settings";
import { cn } from "@/lib/utils";
import { ChipGroup } from "./card/ChipGroup";
import { ComponentPicks } from "./ComponentPicks";
import { ExportScript } from "./ExportScript";
import { Lead } from "./card/Parts";
import { ThemeCard } from "./card/ThemeCard";
import { Hint } from "./controls";
import type { Builder } from "./useBuilder";

const UTILITY_INFO: Record<UtilityGroup, [string, string, UtilityGroup | null]> = {
  colors: ["Colour utilities", "ui-bg-indigo-500, ui-text-rose-700, ui-border-primary-300 …", null],
  text: ["Text sizes and weights", "ui-text-xs to ui-text-5xl, ui-font-semibold", null],
  shape: ["Corners, shadows and borders", "ui-rounded-2xl, ui-shadow-lg, ui-border", null],
  screens: ["Screen-size versions", "md:ui-text-2xl, lg:ui-shadow-lg … for text, corners and shadows", null],
  states: ["Hover and focus versions", "hover:ui-bg-primary-600, focus:ui-border-success-500", "colors"],
  gradients: ["Gradient building blocks", "ui-bg-linear-to-r ui-from-primary ui-to-rose-500, ui-bg-radial, ui-from-10%", null],
};
const DEVICES: [Device, string, typeof Monitor][] = [["desktop", "Desktop", Monitor], ["tablet", "Tablet", Tablet], ["phone", "Phone", Smartphone]];

/** Where the font files go, and ui.css with them as one ZIP. */
function FontFilesStep({ b, css, name, n }: { b: Builder; css: string; name: string; n: number }) {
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
      z.file(name, css);
      for (const f of files.faces) z.file(`fonts/${f.file}`, f.data);
      downloadBlob(await z.generateAsync({ type: "blob" }), "ui-css-with-fonts.zip");
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-col gap-2">
      <p className="text-sm">
        <b className="font-semibold">{n}.</b> Save your font files in a fonts folder next to {name}, in {dir}.
      </p>
      <CodeBox title={`${dir}/`} code={cf.faces.map((f) => f.file).join("\n")} copyLabel="Copy the font file names" />
      {files ? (
        <button type="button" onClick={zip} disabled={busy} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium hover:border-primary/60 disabled:opacity-60">
          <Download className="size-4" aria-hidden="true" /> {busy ? "Making the ZIP…" : `Download ${name} with the fonts (ZIP)`}
        </button>
      ) : (
        <Hint>The font files aren&apos;t in this browser, so they can&apos;t go in a ZIP. Use the copies you have, or add them again in the Text step.</Hint>
      )}
      <Hint>
        {name} finds them at <code>fonts/…</code>, next to itself. Keep the file names as they are.
      </Hint>
    </li>
  );
}

/** One row of the summary on the left: what you chose, and a way back to change it. */
function SummaryRow({ title, value, lead, step, goStep }: { title: string; value: string; lead: ReactNode; step: number; goStep: (n: number) => void }) {
  return (
    <button type="button" onClick={() => goStep(step)} aria-label={`Change ${title.toLowerCase()}`} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {lead}
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-[14px] font-semibold">{title}</b>
        <small className="truncate text-[12.5px] text-muted-foreground">{value}</small>
      </span>
      <span className="text-xs text-primary">Change</span>
    </button>
  );
}

/** Step 6. Look the theme over on a real page; the file and how to add it are in the panel on the right. */
export function ExportCard({
  b,
  css,
  mode,
  onMode,
  font,
  goStep,
}: {
  b: Builder;
  /** The theme for the preview frame (no font files). */
  css: string;
  mode: "light" | "dark";
  onMode: (m: "light" | "dark") => void;
  font?: PreviewFont | null;
  goStep: (n: number) => void;
}) {
  const s = b.settings;
  const [view, setView] = useState<"screen" | "states">("screen");
  const [device, setDevice] = useState<Device>("desktop");
  const [unfold, setUnfold] = useState(false);
  const [shown, setShown] = useState(false);
  // The panel slides in when you arrive, so it is clear it belongs to this step.
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, []);

  // Minified is a choice of the person, kept in this browser and not in the theme.
  const [minified, setMinified] = useState(false);
  useEffect(() => {
    try {
      setMinified(localStorage.getItem(EXPORT_MINIFIED_KEY) === "1");
    } catch {
      /* private mode: the switch just starts off */
    }
  }, []);
  const chooseMinified = (v: boolean) => {
    setMinified(v);
    try {
      localStorage.setItem(EXPORT_MINIFIED_KEY, v ? "1" : "0");
    } catch {
      /* not saved */
    }
  };

  const file = useMemo(() => exportCss(s, minified), [s, minified]);
  const readable = useMemo(() => (minified ? uiCss(s) : file), [s, minified, file]);
  const fileName = cssName(minified);
  // Both sizes, for the switch.
  const fileSizes = useMemo(() => ({ raw: readable.length, min: minified ? file.length : minifyCss(readable).length }), [readable, file, minified]);
  const frameCss = useMemo(() => (view === "states" ? `${css}\n${forcedStatesCss(css)}` : css), [css, view]);
  const darkOff = s.dark === "off";
  const shownMode = darkOff ? "light" : mode;
  const U = s.utilities;
  // The size of the file this person would download, for some other settings.
  const measure = useMemo(() => (t: typeof s) => (minified ? minifyCss(uiCss(t)) : uiCss(t)).length, [minified]);
  const measureLeaveOut = useMemo(() => (leaveOut: string[]) => measure({ ...s, leaveOut }), [measure, s]);
  // What each group adds to this theme's file: the file with it, minus the file without it.
  const sizes = useMemo(() => {
    const full = measure({ ...s, utilities: { ...ALL_UTILITIES } });
    return {
      ...(Object.fromEntries(UTILITY_GROUPS.map((g) => [g, full - measure({ ...s, utilities: { ...ALL_UTILITIES, [g]: false, ...(g === "colors" ? { states: false } : {}) } })])) as Record<UtilityGroup, number>),
      datatables: measure({ ...s, datatables: true }) - measure({ ...s, datatables: false }),
    };
  }, [s, measure]);
  const kb = (n: number) => `+${sizeLabel(Math.max(100, n))}`;
  const script = useMemo(() => scriptFor(s.leaveOut), [s.leaveOut]);
  const layout = useMemo(() => starterLayout({ dark: s.dark, minified, script: script.needed }), [s.dark, minified, script.needed]);
  const custom = s.font === "custom" && s.customFont;
  // The steps on the right are numbered as they appear: the file, then the fonts, the link, ui.js, the components.
  const nFont = 2;
  const nLink = custom ? 3 : 2;
  const nScript = nLink + 1;
  const nOpen = nScript + (script.needed ? 1 : 0);

  const toggles: { id: string; label: string; hint: string; size: string; on: boolean; blocked?: boolean; set: (v: boolean) => void }[] = [
    ...UTILITY_GROUPS.map((g) => {
      const [label, example, needs] = UTILITY_INFO[g];
      const blocked = !!((needs && !U[needs]) || (g === "screens" && !U.text && !U.shape));
      return { id: g, label, hint: blocked ? (g === "states" ? "Needs the colour utilities" : "Needs text or corners") : example, size: kb(sizes[g]), on: U[g] && !blocked, blocked, set: (v: boolean) => b.update({ utilities: { ...U, [g]: v } }) };
    }),
    { id: "datatables", label: "DataTables look", hint: "For pages that use the DataTables jQuery plugin", size: kb(sizes.datatables), on: s.datatables, set: (v) => b.update({ datatables: v }) },
  ];

  const left = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold">Your theme</p>
          <p className="truncate text-xs text-muted-foreground">{s.name || "Untitled theme"}</p>
        </div>
        <div role="group" aria-label="Preview mode" className="inline-flex shrink-0 gap-0.5 rounded-lg border border-border bg-surface p-0.5">
          {(["light", "dark"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={shownMode === m} disabled={m === "dark" && darkOff} onClick={() => onMode(m)} className={cn("h-7 rounded-md px-2.5 text-xs font-medium capitalize disabled:cursor-not-allowed disabled:opacity-40", shownMode === m ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col">
        <SummaryRow
          title="Colour"
          value={`${colorNames(s).length} colours`}
          step={1}
          goStep={goStep}
          lead={
            <span className="flex shrink-0 overflow-hidden rounded-[9px] ring-1 ring-inset ring-black/10" aria-hidden="true">
              {colorNames(s).slice(0, 4).map((c) => (
                <i key={c} className="block size-[26px] first:rounded-l-[9px] last:rounded-r-[9px]" style={{ background: colorHex(s, c), width: 14 }} />
              ))}
            </span>
          }
        />
        <SummaryRow title="Text" value={`${fontLabel(s)}, ${s.base}px`} step={2} goStep={goStep} lead={<Lead className="size-[34px] rounded-[10px] text-sm">Aa</Lead>} />
        <SummaryRow title="Shape" value={`${LOOKS[s.look].label}, ${s.radius}px corners`} step={3} goStep={goStep} lead={<Lead className="size-[34px] rounded-[10px] text-sm">◻</Lead>} />
        <SummaryRow title="Motion" value={`${s.motion === "off" ? "No" : s.motion} motion, ${s.hover} hover`} step={4} goStep={goStep} lead={<Lead className="size-[34px] rounded-[10px] text-sm">↗</Lead>} />
      </div>
    </div>
  );

  const body = (
    <>
      <p className="text-sm text-muted-foreground">Look it over on a real page. Then export on the right.</p>
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["screen", "Sample screen"],
            ["states", "All states"],
          ] as const
        ).map(([v, t]) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("h-9 rounded-full border px-3.5 text-sm font-medium", view === v ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-surface hover:border-primary/45")}>
            {t}
          </button>
        ))}
        <span className="ml-auto inline-flex gap-0.5" role="group" aria-label="Preview width">
          {DEVICES.map(([d, name, Icon]) => (
            <button key={d} type="button" aria-pressed={device === d} aria-label={name} title={name} onClick={() => setDevice(d)} className={cn("grid size-8 place-items-center rounded-md", device === d ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </span>
      </div>
      <div className="max-h-[420px] overflow-auto rounded-xl border border-border bg-surface p-3">
        <DeviceFrame width={DEVICE_WIDTHS[device]}>
          <BootstrapFrame title="Theme preview" body={view === "states" ? STATES_SCREEN : SAMPLE_SCREEN} themeCss={frameCss} mode={shownMode} font={font} fit minHeight={280} />
        </DeviceFrame>
      </div>
      <ComponentPicks leaveOut={s.leaveOut} onChange={(leaveOut) => b.update({ leaveOut })} measure={measureLeaveOut} kb={(bytes) => sizeLabel(Math.max(100, bytes))} />
      <ChipGroup title="Utilities and DataTables" note="Leave out what you don't use. The size updates.">
        {toggles.map((t) => (
          <label key={t.id} title={t.hint} className={cn("inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm", t.blocked ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-primary/45", t.on ? "border-primary/60 bg-primary/10" : "border-border bg-surface")}>
            <input type="checkbox" className="size-4 accent-primary" checked={t.on} disabled={t.blocked} onChange={(e) => t.set(e.target.checked)} />
            <span className="font-medium">{t.label}</span>
            <small className="font-mono text-xs text-muted-foreground">{t.size}</small>
          </label>
        ))}
      </ChipGroup>
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <button type="button" onClick={() => setUnfold((u) => !u)} aria-expanded={unfold} className="self-start text-[13px] text-primary underline underline-offset-2">
          {unfold ? "Hide the file" : "Show the whole file"}
        </button>
        {unfold && <CodeBox title="ui.css" code={readable} copyLabel="Copy ui.css" />}
      </div>
    </>
  );

  const panel = (
    <>
      <ol className="flex flex-col gap-4">
        <li className="flex flex-col gap-2">
          <p className="text-sm">
            <b className="font-semibold">1.</b> Save it in <code className="rounded bg-muted px-1 font-mono text-[0.95em]">public/css</code>.
          </p>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2">
            <input type="checkbox" role="switch" className="mt-0.5 size-4 accent-primary" checked={minified} onChange={(e) => chooseMinified(e.target.checked)} />
            <span className="flex flex-col">
              <b className="text-sm font-medium">Minified</b>
              <small className="text-[12.5px] text-muted-foreground">
                {sizeLabel(fileSizes.raw)} becomes {sizeLabel(fileSizes.min)}. It is harder to read, and it opens in Theme Builder too.
              </small>
            </span>
          </label>
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([file], { type: "text/css" }), fileName)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Download className="size-4" aria-hidden="true" /> Download {fileName} <span className="font-medium opacity-70">· {sizeLabel(file.length)}</span>
          </button>
          <CopyButton text={file} label={`Copy the whole ${fileName}`} className="h-8 justify-center px-3" />
        </li>
        {custom && <FontFilesStep b={b} css={file} name={fileName} n={nFont} />}
        <li className="flex flex-col gap-2">
          <p className="text-sm">
            <b className="font-semibold">{nLink}.</b> Add one line after Bootstrap, in your layout.
          </p>
          <div className="flex items-start gap-2 overflow-hidden rounded-lg border border-border bg-card px-3 py-2">
            <code className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere font-mono text-[11.5px] text-zinc-300">{cssLine(minified)}</code>
            <CopyButton text={cssLine(minified)} label={`Copy the ${fileName} line`} />
          </div>
          <details className="rounded-lg border border-border bg-card">
            <summary className="cursor-pointer select-none px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">Or start from a layout file</summary>
            <div className="flex flex-col gap-2 border-t border-border p-3">
              <p className="text-[13px] text-muted-foreground">
                A page layout with Bootstrap and your files already in it. Save it as <code className="font-mono text-foreground">resources/views/components/layouts/app.blade.php</code>, then wrap a page in <code className="font-mono text-foreground">&lt;x-layouts.app&gt;</code>.
              </p>
              <button
                type="button"
                onClick={() => downloadBlob(new Blob([layout], { type: "text/plain" }), "app.blade.php")}
                className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium hover:border-primary/60"
              >
                <Download className="size-4" aria-hidden="true" /> Download app.blade.php
              </button>
              <CodeBox title="app.blade.php" code={layout} copyLabel="Copy the layout" maxHeight={240} />
            </div>
          </details>
        </li>
        {script.needed && (
          <li className="flex flex-col gap-2">
            <p className="text-sm">
              <b className="font-semibold">{nScript}.</b> Some of what you kept needs ui.js. Add it once, too.
            </p>
            <ExportScript modules={script.modules} minified={minified} />
          </li>
        )}
        <li className="flex flex-col gap-2">
          <p className="text-sm">
            <b className="font-semibold">{nOpen}.</b> Copy components. The library shows them in this theme.
          </p>
          <Link href="/components" onClick={() => showInLibrary(b.settings, b.id)} className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium hover:border-primary/60">
            Open the components →
          </Link>
        </li>
      </ol>
      {!script.needed && <Hint>Nothing you kept needs ui.js, so there is no script to add.</Hint>}
      <Hint>
        To change it later, choose <b>Update my ui.css</b> in step 1. Your settings are inside the file.
      </Hint>
    </>
  );

  return (
    <ThemeCard
      label="Export"
      left={left}
      pinned
      onClose={() => undefined}
      details={shown ? { key: "export", title: "Export", sub: "Your ui.css is ready. Four steps and you're done.", lead: <Lead>↓</Lead>, body: panel } : null}
    >
      {body}
    </ThemeCard>
  );
}
