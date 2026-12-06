"use client";

import { ArrowLeft, ArrowRight, Check, Eye, Monitor, Moon, Plus, Smartphone, SlidersHorizontal, Sun, Tablet, Trash2 } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { SelectMenu } from "@/components/ui/select-menu";
import { BootstrapFrame } from "@/components/ui-library/BootstrapFrame";
import { changedAgo } from "@/lib/time-ago";
import { DEVICE_WIDTHS, DeviceFrame, type Device } from "@/components/ui-library/DeviceFrame";
import { SAMPLE_SCREEN, STATES_SCREEN, cardPreview } from "@/lib/ui-theme/builder";
import { forcedStatesCss, previewCss } from "@/lib/ui-theme/library";
import { fontLabel } from "@/lib/ui-theme/settings";
import { cn } from "@/lib/utils";
import { PreviewPane } from "./card/PreviewPane";
import { ColourCard } from "./ColourCard";
import { selectCls } from "./controls";
import { usePreviewFont } from "./FontUpload";
import { GetFileStep, ShapeStep, StatesStep, TextStep } from "./steps";
import { StartCard } from "./StartCard";
import { STEPS, Stepper } from "./Stepper";
import { useBuilder } from "./useBuilder";

function Toggle<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: [T, string, React.ReactNode][]; onChange: (v: T) => void; disabled?: (v: T) => boolean }) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-lg border border-border bg-surface p-0.5">
      {options.map(([v, name, icon]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          aria-label={name}
          title={name}
          disabled={disabled?.(v)}
          onClick={() => onChange(v)}
          className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium disabled:opacity-40", value === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {icon}
        </button>
      ))}
    </div>
  );
}

export function ThemeBuilder() {
  const b = useBuilder();
  const s = b.settings;
  const [step, setStep] = useState(0);
  const [start, setStart] = useState({ ready: false, updateOnly: false });
  const [view, setView] = useState<"screen" | "states">("screen");
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [device, setDevice] = useState<Device>("desktop");
  const [pane, setPane] = useState<"settings" | "preview">("settings");
  const [confirmDelete, setConfirmDelete] = useState(false);
  // A theme made from Color palette opens on its colours, ready to trim and change.
  useEffect(() => {
    if (b.fromPalette) setStep(1);
  }, [b.fromPalette]);
  // A ui.css sent from Components: open on its colours.
  useEffect(() => {
    if (b.openedFile) setStep(1);
  }, [b.openedFile]);

  // The file is rebuilt on every change; let typing and dragging stay smooth while it catches up.
  const deferred = useDeferredValue(s);
  const css = useMemo(() => previewCss(deferred), [deferred]);
  const frameCss = useMemo(() => (view === "states" ? `${css}\n${forcedStatesCss(css)}` : css), [css, view]);
  const shownMode = s.dark === "off" ? "light" : mode;
  const previewFont = usePreviewFont(b);
  const cardBody = useMemo(() => cardPreview(deferred), [deferred]);
  const cardView = step <= 1;
  const updateOnly = step === 0 && start.updateOnly;

  const goStep = (n: number) => {
    setStep(n);
    if (n === 4) setView("states");
    else if (step === 4) setView("screen");
    setPane("settings");
  };

  const widthNote = { phone: `Phone · 375px, under md (${s.breakpoints.md}px)`, tablet: `Tablet · 768px: md ${s.breakpoints.md <= 768 ? "on" : "off"}`, desktop: `Desktop · 1200px: lg ${s.breakpoints.lg <= 1200 ? "on" : "off"}` }[device];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-semibold tracking-tight">Theme Builder</h1>
        <input value={s.name} onChange={(e) => b.update({ name: e.target.value })} aria-label="Theme name" className={cn(selectCls, "w-40 font-medium")} />
        <span className="inline-flex h-9 items-center gap-1.5 text-xs text-muted-foreground">
          <Check className="size-3.5 text-success" aria-hidden="true" /> Saved in this browser
        </span>
        <SelectMenu
          label="Your themes"
          search="Find a theme"
          emptyText="No theme with that name"
          className="w-44"
          value={b.id}
          onChange={(v) => {
            setConfirmDelete(false);
            if (v.startsWith("studio:")) b.openStudio(v.slice(7));
            else b.open(v);
          }}
          groups={[
            { items: b.themes.map((t) => ({ value: t.id, label: t.settings.name, dot: t.settings.colors.primary, meta: t.id === b.id ? "Open now" : changedAgo(t.updatedAt) })) },
            ...(b.studio.length
              ? [{ label: "From Theme Studio (opens a copy)", items: b.studio.map((t) => ({ value: `studio:${t.id}`, label: t.name, dot: t.brand, tag: "Theme Studio", meta: changedAgo(t.updatedAt) })) }]
              : []),
          ]}
          actions={[
            {
              label: "New theme",
              icon: <Plus aria-hidden="true" />,
              onSelect: () => {
                setConfirmDelete(false);
                b.create();
              },
            },
          ]}
        />
        <span className="inline-flex h-9 items-center gap-2 text-xs">
          {confirmDelete ? (
            <>
              Delete “{s.name}”?
              <button type="button" onClick={() => (b.remove(), setConfirmDelete(false))} className="rounded-md bg-destructive/15 px-2 py-1 font-medium text-destructive">
                Delete
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-md px-2 py-1 text-muted-foreground hover:text-foreground">
                Keep it
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete this theme" title="Delete this theme" className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive">
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          )}
        </span>
      </div>

      <Stepper step={step} onStep={goStep} dimFrom={updateOnly ? 1 : undefined} />
      {updateOnly && <p className="mx-auto -mt-2 w-full max-w-[1180px] text-sm text-muted-foreground">You&apos;re done if you only wanted to update. The other steps are only for changing your theme.</p>}

      {cardView && (
        <>
          {step === 0 ? <StartCard b={b} onGo={goStep} onState={setStart} /> : <ColourCard b={b} left={<PreviewPane name={s.name} css={css} body={cardBody} mode={shownMode} onMode={setMode} darkOff={s.dark === "off"} font={previewFont} />} />}
          <div className="mx-auto flex w-full max-w-[1180px] justify-between gap-2 border-t border-border pt-5">
            <button type="button" onClick={() => goStep(step - 1)} className={cn("inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm", step === 0 && "invisible")}>
              <ArrowLeft className="size-4" aria-hidden="true" /> Back
            </button>
            {step === 0 && (!start.ready || updateOnly) ? (
              <span />
            ) : (
              <button type="button" onClick={() => goStep(step + 1)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
                Next: {STEPS[step + 1]} <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}

      <div role="group" aria-label="Show" className={cn("flex gap-1 rounded-lg border border-border bg-surface p-1 lg:hidden", cardView && "hidden")}>
        {(
          [
            ["settings", "Settings", <SlidersHorizontal key="s" className="size-4" aria-hidden="true" />],
            ["preview", "Preview", <Eye key="p" className="size-4" aria-hidden="true" />],
          ] as const
        ).map(([v, text, icon]) => (
          <button key={v} type="button" aria-pressed={pane === v} onClick={() => setPane(v)} className={cn("inline-flex h-8 flex-1 items-center justify-center gap-2 rounded-md text-sm font-medium", pane === v ? "bg-muted text-foreground" : "text-muted-foreground")}>
            {icon}
            {text}
          </button>
        ))}
      </div>

      <div className={cn("grid items-start gap-5 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]", cardView && "hidden")}>
        <section aria-label="Theme settings" className={cn("min-w-0 rounded-2xl border border-border bg-card", pane === "preview" && "hidden lg:block")}>
          <div className="p-4">
            {step === 2 && <TextStep b={b} />}
            {step === 3 && <ShapeStep b={b} />}
            {step === 4 && <StatesStep b={b} />}
            {step === 5 && <GetFileStep b={b} goStep={goStep} />}
          </div>
          <div className="flex justify-between gap-2 border-t border-border p-4">
            <button type="button" onClick={() => goStep(step - 1)} className={cn("inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm", step === 0 && "invisible")}>
              <ArrowLeft className="size-4" aria-hidden="true" /> Back
            </button>
            {step < 5 ? (
              <button type="button" onClick={() => goStep(step + 1)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
                Next: {STEPS[step + 1]} <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <Link href="/components" className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
                Components <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>

        <section aria-label="Live preview" className={cn("min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:sticky lg:top-4", pane === "settings" && "hidden lg:block")}>
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
            <div role="group" aria-label="Preview" className="inline-flex gap-0.5 rounded-lg border border-border bg-surface p-0.5">
              {(
                [
                  ["screen", "Sample screen"],
                  ["states", "All states"],
                ] as const
              ).map(([v, t]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("h-7 rounded-md px-2.5 text-xs font-medium", view === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {t}
                </button>
              ))}
            </div>
            <Toggle
              label="Light or dark preview"
              value={shownMode}
              onChange={setMode}
              disabled={(v) => v === "dark" && s.dark === "off"}
              options={[
                ["light", "Light", <Sun key="l" className="size-3.5" aria-hidden="true" />],
                ["dark", "Dark", <Moon key="d" className="size-3.5" aria-hidden="true" />],
              ]}
            />
            <span className="ml-auto" />
            <Toggle
              label="Preview width"
              value={device}
              onChange={setDevice}
              options={[
                ["phone", "Phone", <Smartphone key="p" className="size-3.5" aria-hidden="true" />],
                ["tablet", "Tablet", <Tablet key="t" className="size-3.5" aria-hidden="true" />],
                ["desktop", "Desktop", <Monitor key="d" className="size-3.5" aria-hidden="true" />],
              ]}
            />
          </div>
          <div className="max-h-[calc(100dvh-9rem)] overflow-auto bg-surface p-3">
            <DeviceFrame width={DEVICE_WIDTHS[device]}>
              <BootstrapFrame title="Theme preview" body={view === "states" ? STATES_SCREEN : SAMPLE_SCREEN} themeCss={frameCss} mode={shownMode} font={previewFont} fit minHeight={300} />
            </DeviceFrame>
          </div>
          <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border px-3 py-2 text-xs text-muted-foreground">
            <span>{widthNote}</span>
            <span>{view === "states" ? "Every state at once, so you don't need a mouse." : `${fontLabel(s)} · ${s.radius}px corners · ${s.motion === "off" ? "no motion" : `${s.motion} motion`}`}</span>
          </p>
        </section>
      </div>
    </div>
  );
}
