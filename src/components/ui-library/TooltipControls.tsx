"use client";

import { Plus } from "lucide-react";
import { tooltipColors, type TooltipLook } from "@/lib/ui-theme/components/tooltip";
import { DARK_INK } from "@/lib/ui-theme/scale";
import { colorHex, type UiSettings } from "@/lib/ui-theme/settings";
import { cn } from "@/lib/utils";
import { Choice } from "./Choice";

const RAINBOW = "conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)";

/** Round colour buttons, then a picker for any other colour. */
function Swatches({ label, value, options, onChange }: { label: string; value: string; options: [string, string, string][]; onChange: (v: string) => void }) {
  const own = value.startsWith("#");
  const dot = (on: boolean) => cn("size-6 rounded-full border border-white/25 transition", on && "ring-2 ring-primary ring-offset-2 ring-offset-card");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2 py-0.5">
        {options.map(([v, name, hex]) => (
          <button key={v} type="button" aria-label={name} title={name} aria-pressed={value === v} onClick={() => onChange(v)} className={dot(value === v)} style={{ background: hex }} />
        ))}
        {/* A rainbow with a plus until you pick one, so it doesn't look like one of the ready colours. */}
        <span className={cn(dot(own), "relative grid place-items-center focus-within:ring-2 focus-within:ring-primary")} style={{ background: own ? value : RAINBOW }}>
          {!own && <Plus className="size-3.5 text-white drop-shadow-[0_0_2px_rgb(0_0_0/.8)]" aria-hidden="true" />}
          <input type="color" aria-label={`${label}: your own`} title="Your own" value={own ? value : "#6d28d9"} onChange={(ev) => onChange(ev.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </span>
      </div>
    </div>
  );
}

const THEME = (s: UiSettings, name: string): [string, string, string] => [name, name[0].toUpperCase() + name.slice(1), colorHex(s, name)];
/** "Automatic" is half dark and half white. */
const AUTO = `linear-gradient(135deg, ${DARK_INK} 50%, #fff 50%)`;

export function TooltipControls({
  look,
  onChange,
  open,
  onOpen,
  settings,
  mode,
  preview,
}: {
  look: TooltipLook;
  onChange: (look: TooltipLook) => void;
  open: boolean;
  onOpen: (open: boolean) => void;
  settings: UiSettings;
  mode: "light" | "dark";
  preview: boolean;
}) {
  const set = (change: Partial<TooltipLook>) => onChange({ ...look, ...change });
  const { ratio } = tooltipColors(look, settings, mode);
  const readable = ratio >= 4.5;
  return (
    <div className="flex flex-col gap-2.5 border-b border-border px-3 py-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Choice label="Position" value={look.placement} options={[["top", "Top"], ["right", "Right"], ["bottom", "Bottom"], ["left", "Left"]]} onChange={(placement) => set({ placement })} />
        <Choice label="Line up" value={look.align} options={[["start", "Start"], ["center", "Centre"], ["end", "End"]]} onChange={(align) => set({ align })} />
        <Choice label="Text size" value={look.size} options={[["sm", "Small"], ["md", "Medium"], ["lg", "Large"]]} onChange={(size) => set({ size })} />
        <Choice label="Arrow" value={look.arrow ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]} onChange={(v) => set({ arrow: v === "on" })} />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Choice
          label="Transition"
          value={look.transition}
          options={[["slide", "Slide"], ["fade", "Fade"], ["grow", "Grow"], ["none", "None"]]}
          onChange={(transition) => {
            set({ transition });
            // A hint that is held open has no way in to watch.
            onOpen(false);
          }}
        />
        {preview && <Choice label="Open" value={open ? "always" : "hover"} options={[["always", "Always"], ["hover", "On hover"]]} onChange={(v) => onOpen(v === "always")} />}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Swatches
          label="Background"
          value={look.background}
          options={[["", "Dark (default)", DARK_INK], ["light", "Light", "#fff"], ...["primary", "success", "warning", "danger", "info"].map((c) => THEME(settings, c))]}
          onChange={(background) => set({ background })}
        />
        <Swatches
          label="Text colour"
          value={look.textColor}
          options={[["", "Automatic", AUTO], ["white", "White", "#fff"], ["dark", "Dark", DARK_INK], ...["primary", "success", "danger"].map((c) => THEME(settings, c))]}
          onChange={(textColor) => set({ textColor })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground sm:max-w-sm">
          Hint
          <input type="text" value={look.hint} maxLength={120} onChange={(ev) => set({ hint: ev.target.value })} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 text-sm text-foreground" />
        </label>
        <p role="status" className={cn("text-xs font-medium", readable ? "text-emerald-400" : "text-amber-300")}>
          {readable ? "Readable" : "Hard to read"} {ratio.toFixed(1)}:1
        </p>
        {!readable && look.textColor !== "" && (
          <button type="button" onClick={() => set({ textColor: "" })} className="h-7 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted">
            Use readable text
          </button>
        )}
      </div>
    </div>
  );
}
