"use client";

import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { SelectMenu } from "@/components/ui/select-menu";
import { changedAgo } from "@/lib/time-ago";
import { cardPreview } from "@/lib/ui-theme/builder";
import { previewCss, showInLibrary } from "@/lib/ui-theme/library";
import { cn } from "@/lib/utils";
import { PreviewPane } from "./card/PreviewPane";
import { ColourCard } from "./ColourCard";
import { selectCls } from "./controls";
import { ExportCard } from "./ExportCard";
import { usePreviewFont } from "./FontUpload";
import { MotionCard } from "./MotionCard";
import { ShapeCard } from "./ShapeCard";
import { StartCard } from "./StartCard";
import { STEPS, Stepper } from "./Stepper";
import { TextCard } from "./TextCard";
import { useBuilder } from "./useBuilder";

/** The Theme Builder: six steps, each one card. Your theme on the left, settings in the middle, details on the right. */
export function ThemeBuilder() {
  const b = useBuilder();
  const s = b.settings;
  const [step, setStep] = useState(0);
  const [start, setStart] = useState({ ready: false, updateOnly: false });
  const [mode, setMode] = useState<"light" | "dark">("light");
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
  const cardBody = useMemo(() => cardPreview(deferred), [deferred]);
  const shownMode = s.dark === "off" ? "light" : mode;
  const previewFont = usePreviewFont(b);
  const updateOnly = step === 0 && start.updateOnly;
  const last = step === STEPS.length - 1;

  const goStep = (n: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, n)));
  const left = <PreviewPane name={s.name} css={css} body={cardBody} mode={shownMode} onMode={setMode} darkOff={s.dark === "off"} font={previewFont} />;

  return (
    <div className="flex flex-col gap-5">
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
            ...(b.studio.length ? [{ label: "From Theme Studio (opens a copy)", items: b.studio.map((t) => ({ value: `studio:${t.id}`, label: t.name, dot: t.brand, tag: "Theme Studio", meta: changedAgo(t.updatedAt) })) }] : []),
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

      {step === 0 && <StartCard b={b} onGo={goStep} onState={setStart} />}
      {step === 1 && <ColourCard b={b} left={left} />}
      {step === 2 && <TextCard b={b} left={left} />}
      {step === 3 && <ShapeCard b={b} left={left} />}
      {step === 4 && <MotionCard b={b} left={left} css={css} mode={shownMode} font={previewFont} />}
      {step === 5 && <ExportCard b={b} css={css} mode={mode} onMode={setMode} font={previewFont} goStep={goStep} />}

      <div className="mx-auto flex w-full max-w-[1180px] justify-between gap-2 border-t border-border pt-5">
        <button type="button" onClick={() => goStep(step - 1)} className={cn("inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm", step === 0 && "invisible")}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </button>
        {step === 0 && (!start.ready || updateOnly) ? (
          <span />
        ) : last ? (
          <Link href="/components" onClick={() => showInLibrary(b.settings, b.id)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            Components <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" onClick={() => goStep(step + 1)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            Next: {STEPS[step + 1]} <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
