"use client";

import type { ReactNode } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { ColourField } from "@/components/ui/colour-picker";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** The big card on the left, with the result. */
export function Main({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={cn("motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-2xl border border-border bg-card p-5", className)}>
      {children}
    </section>
  );
}

/** The settings beside it. Fill it with Section blocks. */
export function Settings({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside aria-label={label} className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
      {children}
    </aside>
  );
}

/** A settings block with no title of its own. */
export function Block({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 border-t border-border px-5 py-4 first:border-t-0">{children}</div>;
}

interface RangeProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}
export function Range({ label, value, onChange, min, max, step = 1, unit = "" }: RangeProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {value}
          {unit}
        </span>
      </div>
      <Slider aria-label={label} min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} />
    </div>
  );
}

export function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-0.5">
        <Label htmlFor={id}>{label}</Label>
        {hint && <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** A label on the left and a colour on the right. `name` is what screen readers hear when the label alone isn't enough. */
export function ColourRow({ label, name = label, value, onChange }: { label: string; name?: string; value: string; onChange: (hex: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="min-w-0 text-[13px] font-medium">{label}</span>
      <ColourField label={name} value={value} onChange={onChange} />
    </div>
  );
}

/** Code to copy, with its own scrolling so a long result doesn't push the page down. */
export function CodeOut({ title, code, label, aside }: { title: string; code: string; label: string; aside?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {aside ?? <h2 className="text-sm font-semibold">{title}</h2>}
        <CopyButton text={code} label={label} className="h-9 px-3 text-[13px]" />
      </div>
      <pre aria-label={title} tabIndex={0} className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-surface p-4 font-mono text-[13px] leading-relaxed text-foreground wrap-anywhere">
        {code}
      </pre>
    </div>
  );
}

/** The look of a picture button in a grid of choices. */
export const tileButton =
  "flex min-w-0 flex-col items-center gap-2 rounded-xl border border-border bg-card px-1.5 pb-2.5 pt-2 text-center text-[13px] font-medium transition hover:border-input aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]";
