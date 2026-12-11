"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { type ShadowLayer, shadowCss, shadowValue } from "@/lib/design/css";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";

const MAX_LAYERS = 5;
type Raw = Omit<ShadowLayer, "id">;
const L = (x: number, y: number, blur: number, spread: number, opacity: number, inset = false): Raw => ({ x, y, blur, spread, opacity, inset, colour: "#0f172a" });

/** Layered shadows look more natural than one: a tight dark one for the edge and a wide soft one for depth. */
const PRESETS: { name: string; layers: Raw[] }[] = [
  { name: "Subtle", layers: [L(0, 1, 2, 0, 8), L(0, 1, 3, 0, 6)] },
  { name: "Soft", layers: [L(0, 2, 4, -1, 8), L(0, 8, 24, -4, 12)] },
  { name: "Raised", layers: [L(0, 4, 6, -2, 10), L(0, 16, 32, -8, 18)] },
  { name: "Floating", layers: [L(0, 2, 4, 0, 6), L(0, 12, 24, -6, 12), L(0, 32, 64, -16, 18)] },
  { name: "Pressed", layers: [L(0, 2, 6, 0, 18, true)] },
];

let nextId = 100;
const withIds = (layers: Raw[]): ShadowLayer[] => layers.map((l) => ({ ...l, id: nextId++ }));

const SLIDERS: { key: "x" | "y" | "blur" | "spread" | "opacity"; label: string; min: number; max: number; unit: string }[] = [
  { key: "x", label: "Across", min: -60, max: 60, unit: "px" },
  { key: "y", label: "Down", min: -60, max: 60, unit: "px" },
  { key: "blur", label: "Blur", min: 0, max: 120, unit: "px" },
  { key: "spread", label: "Spread", min: -60, max: 60, unit: "px" },
  { key: "opacity", label: "Opacity", min: 0, max: 100, unit: "%" },
];

export function ShadowGenerator() {
  const [layers, setLayers] = useState<ShadowLayer[]>(() => withIds(PRESETS[1].layers));
  const [current, setCurrent] = useState(0);
  const [bg, setBg] = useState("#f1f5f9");
  const [card, setCard] = useState("#ffffff");
  const [radius, setRadius] = useState(16);

  const i = Math.min(current, layers.length - 1);
  const layer = layers[i];
  const setLayer = (patch: Partial<ShadowLayer>) => setLayers(layers.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const css = shadowCss(layers);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="Shadow" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="grid aspect-[16/10] w-full place-items-center rounded-xl border border-border p-8" style={{ background: bg }}>
          <div role="img" aria-label="Shadow preview" className="h-2/5 w-1/2 max-w-72" style={{ background: card, borderRadius: radius, boxShadow: shadowValue(layers) }} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">CSS</h2>
            <CopyButton text={css} label="Copy the CSS" className="h-9 px-3 text-[13px]" />
          </div>
          <pre aria-label="Shadow CSS" className="overflow-x-auto whitespace-pre rounded-lg bg-surface p-4 font-mono text-[13px] leading-relaxed text-foreground">
            {css}
          </pre>
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Start from</h2>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p.name}
                variant="outline"
                size="sm"
                onClick={() => {
                  setLayers(withIds(p.layers));
                  setCurrent(0);
                }}
              >
                {p.name}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <aside aria-label="Shadow settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <Section
          title="Layers"
          hint="Two or three soft layers look more natural than one."
          aside={
            <Button
              variant="outline"
              size="sm"
              disabled={layers.length >= MAX_LAYERS}
              onClick={() => {
                setLayers([...layers, { ...L(0, 6, 16, 0, 12), id: nextId++ }]);
                setCurrent(layers.length);
              }}
            >
              <Plus /> Add
            </Button>
          }
        >
          {layers.length > 0 && (
            <div role="group" aria-label="Layers" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
              {layers.map((l, n) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={n === i}
                  onClick={() => setCurrent(n)}
                  className={cn(
                    "h-8 flex-1 rounded-md px-2 text-[13px] font-medium transition",
                    n === i ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Layer {n + 1}
                </button>
              ))}
            </div>
          )}
        </Section>
        {layer ? (
          <Section
            title={`Layer ${i + 1}`}
            aside={
              <Button variant="ghost" size="sm" onClick={() => setLayers(layers.filter((_, n) => n !== i))}>
                <X /> Remove
              </Button>
            }
          >
            {SLIDERS.map((s) => (
              <div key={s.key} className="flex flex-col gap-1">
                <div className="flex justify-between text-[13px]">
                  <span className="font-medium">{s.label}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {layer[s.key]}
                    {s.unit}
                  </span>
                </div>
                <Slider aria-label={s.label} min={s.min} max={s.max} step={1} value={[layer[s.key]]} onValueChange={([v]) => setLayer({ [s.key]: v })} />
              </div>
            ))}
            <ColourField label="Shadow colour" value={layer.colour} onChange={(colour) => setLayer({ colour })} />
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="shadow-inset">Inside the box</Label>
              <Switch id="shadow-inset" checked={layer.inset} onCheckedChange={(inset) => setLayer({ inset })} />
            </div>
          </Section>
        ) : (
          <p className="border-t border-border px-5 py-4 text-sm text-muted-foreground">No layers, so there&apos;s no shadow. Add one, or start from a preset.</p>
        )}
        <Section title="Preview" aside={<span className="font-mono text-xs text-muted-foreground">{radius}px corners</span>}>
          <Slider aria-label="Corner radius" min={0} max={48} step={1} value={[radius]} onValueChange={([v]) => setRadius(v)} />
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Box</span>
              <ColourField label="Box colour" value={card} onChange={setCard} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Page</span>
              <ColourField label="Page colour" value={bg} onChange={setBg} />
            </div>
          </div>
        </Section>
      </aside>
    </div>
  );
}
