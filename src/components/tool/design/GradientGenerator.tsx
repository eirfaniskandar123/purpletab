"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { type Gradient, type GradientKind, type GradientStop, gradientCss, gradientValue } from "@/lib/design/css";
import { mixHex } from "@/lib/ui-theme/scale";
import { Section } from "@/tools/image-tools";

const MAX_STOPS = 8;

const PRESETS: { name: string; stops: [string, number][]; angle?: number }[] = [
  { name: "Sunset", stops: [["#ff7a18", 0], ["#af002d", 55], ["#319197", 100]] },
  { name: "Ocean", stops: [["#2193b0", 0], ["#6dd5ed", 100]] },
  { name: "Peach", stops: [["#ffecd2", 0], ["#fcb69f", 100]] },
  { name: "Mint", stops: [["#d4fc79", 0], ["#96e6a1", 100]] },
  { name: "Night", stops: [["#0f2027", 0], ["#203a43", 50], ["#2c5364", 100]] },
  { name: "Candy", stops: [["#f093fb", 0], ["#f5576c", 100]] },
];

let nextId = 100;
const toStops = (s: [string, number][]): GradientStop[] => s.map(([colour, at]) => ({ id: nextId++, colour, at }));

export function GradientGenerator() {
  const [g, setG] = useState<Gradient>({ kind: "linear", angle: 135, shape: "circle", smooth: true, stops: toStops(PRESETS[0].stops) });
  const set = (patch: Partial<Gradient>) => setG((old) => ({ ...old, ...patch }));
  const setStop = (id: number, patch: Partial<GradientStop>) => set({ stops: g.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  /** A new stop goes in the middle of the widest gap, in the colour already there. */
  const addStop = () => {
    const sorted = [...g.stops].sort((a, b) => a.at - b.at);
    let best = 0;
    for (let i = 1; i < sorted.length - 1; i++) if (sorted[i + 1].at - sorted[i].at > sorted[best + 1].at - sorted[best].at) best = i;
    const a = sorted[best];
    const b = sorted[best + 1];
    set({ stops: [...g.stops, { id: nextId++, colour: mixHex(a.colour, b.colour, 0.5), at: Math.round((a.at + b.at) / 2) }] });
  };

  const css = gradientCss(g);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="Gradient" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div role="img" aria-label="Gradient preview" className="aspect-[16/9] w-full rounded-xl border border-border" style={{ background: gradientValue(g) }} />
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">CSS</h2>
            <CopyButton text={css} label="Copy the CSS" className="h-9 px-3 text-[13px]" />
          </div>
          <pre aria-label="Gradient CSS" className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-surface p-4 font-mono text-[13px] leading-relaxed text-foreground">
            {css}
          </pre>
          {g.smooth && <p className="text-xs text-muted-foreground">The first line is for older browsers. Newer ones use the second, smoother line.</p>}
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Start from</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => set({ stops: toStops(p.stops) })}
                className="flex flex-col items-center gap-1 rounded-lg p-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <span className="h-10 w-full rounded-md border border-border" style={{ background: `linear-gradient(135deg, ${p.stops.map(([c, at]) => `${c} ${at}%`).join(", ")})` }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <aside aria-label="Gradient settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <Section title="Type">
          <Segmented<GradientKind>
            label="Type"
            value={g.kind}
            options={[
              { value: "linear", label: "Linear" },
              { value: "radial", label: "Radial" },
              { value: "conic", label: "Conic" },
            ]}
            onChange={(kind) => set({ kind })}
          />
        </Section>
        {g.kind === "radial" ? (
          <Section title="Shape">
            <Segmented
              label="Shape"
              value={g.shape}
              options={[
                { value: "circle", label: "Circle" },
                { value: "ellipse", label: "Ellipse" },
              ]}
              onChange={(shape) => set({ shape })}
            />
          </Section>
        ) : (
          <Section title={g.kind === "linear" ? "Angle" : "Start angle"} aside={<span className="font-mono text-xs text-muted-foreground">{g.angle}°</span>}>
            <Slider aria-label="Angle" min={0} max={360} step={1} value={[g.angle]} onValueChange={([angle]) => set({ angle })} />
          </Section>
        )}
        <Section
          title="Colours"
          aside={
            <Button variant="outline" size="sm" onClick={addStop} disabled={g.stops.length >= MAX_STOPS}>
              <Plus /> Add
            </Button>
          }
        >
          <ol className="flex flex-col gap-4">
            {g.stops.map((s, i) => (
              <li key={s.id} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <ColourField label={`Colour ${i + 1}`} value={s.colour} onChange={(colour) => setStop(s.id, { colour })} className="min-w-0 flex-1" />
                  <button
                    type="button"
                    aria-label={`Remove colour ${i + 1}`}
                    disabled={g.stops.length <= 2}
                    onClick={() => set({ stops: g.stops.filter((x) => x.id !== s.id) })}
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <Slider aria-label={`Colour ${i + 1} position`} min={0} max={100} step={1} value={[s.at]} onValueChange={([at]) => setStop(s.id, { at })} />
                  <span className="w-10 shrink-0 text-right font-mono text-xs text-muted-foreground">{Math.round(s.at)}%</span>
                </div>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="Blend">
          <div className="flex items-center justify-between gap-3">
            <span className="flex flex-col gap-0.5">
              <Label htmlFor="grad-smooth">Smooth colour blend</Label>
              <span className="text-xs text-muted-foreground">Mixes in OKLab, so blue to yellow doesn&apos;t turn grey in the middle.</span>
            </span>
            <Switch id="grad-smooth" checked={g.smooth} onCheckedChange={(smooth) => set({ smooth })} />
          </div>
        </Section>
      </aside>
    </div>
  );
}
