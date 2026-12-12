"use client";

import { Check, CircleHelp, Shapes } from "lucide-react";
import { cx } from "./ui";

export const STEPS = ["Upload", "Placement", "Edit", "Export"];

export function Header({
  step,
  maxStep,
  onStep,
  onHelp,
}: {
  step: number;
  maxStep: number;
  onStep: (s: number) => void;
  onHelp: () => void;
}) {
  return (
    <div className="border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-foreground shadow-[0_0_20px_var(--glow)]">
            <Shapes className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold text-foreground">Icon Refactor</div>
            <div className="hidden text-[11px] text-muted-foreground sm:block">App icons, favicons and tab icons</div>
          </div>
        </div>

        <nav className="mx-auto flex items-center gap-1 sm:gap-2" aria-label="Steps">
          {STEPS.map((label, i) => {
            const active = i === step;
            const done = i < step;
            const enabled = i <= maxStep;
            return (
              <div key={label} className="flex items-center gap-1 sm:gap-2">
                {i > 0 && <span className="hidden h-px w-6 bg-border md:block" />}
                <button
                  type="button"
                  disabled={!enabled}
                  onClick={() => onStep(i)}
                  aria-current={active ? "step" : undefined}
                  className={cx(
                    "flex items-center gap-2 rounded-full px-2 py-1.5 text-sm font-medium transition sm:px-3",
                    active && "bg-primary text-primary-foreground shadow-sm shadow-primary/30",
                    !active && enabled && "text-foreground hover:bg-muted",
                    !enabled && "cursor-not-allowed text-muted-foreground",
                  )}
                >
                  <span
                    className={cx(
                      "grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold",
                      active ? "bg-white/25" : done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
              </div>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onHelp}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          <CircleHelp className="h-4 w-4" />
          <span className="hidden sm:inline">Help</span>
        </button>
      </div>
    </div>
  );
}

export function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const items = [
    ["1 · Upload", "Drop a PNG, JPG, SVG or WebP. SVG or 512 px+ works best."],
    ["2 · Placement", "Pick where the icon is used. Each preset knows its sizes, safe zone and rules."],
    ["3 · Edit", "Crop, zoom, pad and tint. Drag the image to move it. Previews and warnings update live."],
    ["4 · Export", "Choose formats, compression and extra sizes, then download one ZIP with code snippets."],
  ];
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60" onClick={onClose}>
      <aside
        className="fade-in h-full w-full max-w-sm overflow-y-auto bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">How it works</h2>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-muted-foreground hover:bg-muted">
            Close
          </button>
        </div>
        <ol className="space-y-4">
          {items.map(([t, d]) => (
            <li key={t}>
              <div className="font-semibold text-foreground">{t}</div>
              <p className="text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-xl bg-accent p-4 text-sm text-accent-foreground">
          Need only compression, resizing or a format change? LocalTab has separate tools for those in the <b>Image</b> menu.
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Everything runs in your browser. Your images are never uploaded to a server.
        </p>
      </aside>
    </div>
  );
}
