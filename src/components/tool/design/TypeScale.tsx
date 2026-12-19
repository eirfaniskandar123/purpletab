"use client";

import { useState } from "react";
import { Field, Note } from "@/components/tool/creator/parts";
import { Counter } from "@/components/tool/text/Counter";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { RATIOS, scaleCode, type ScaleFormat, scaleNotes, type ScaleSettings, sizeAt, typeScale } from "@/lib/design/type-scale";
import { Section } from "@/tools/image-tools";
import { Block, CodeOut, Main, Range, Settings } from "./parts";

const START: ScaleSettings = { fluid: true, from: 360, to: 1240, small: { base: 16, ratio: 1.2 }, large: { base: 18, ratio: 1.25 }, up: 6, down: 2 };
/** The two screen widths stay at least this far apart. */
const APART = 100;

function CountRow({ id, label, name = label, ...rest }: { id: string; label: string; name?: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      <Counter id={id} label={name} {...rest} />
    </div>
  );
}

export function TypeScale() {
  const [s, setS] = useState<ScaleSettings>(START);
  const [width, setWidth] = useState(START.to);
  const [view, setView] = useState<"list" | "page">("list");
  const [format, setFormat] = useState<ScaleFormat>("css");
  const [text, setText] = useState("A quiet morning by the river");
  const set = (p: Partial<ScaleSettings>) => setS((v) => ({ ...v, ...p }));

  const sizes = typeScale(s);
  const at = Math.max(s.from, Math.min(s.to, width));
  const px = (name: string) => sizeAt(sizes.find((x) => x.name === name) ?? (name.includes("xl") ? sizes[sizes.length - 1] : sizes[0]), at, s);
  const ratio = (which: "small" | "large", label: string) => (
    <Field label="Step between sizes">
      <SelectMenu label={label} value={String(s[which].ratio)} onChange={(v) => set({ [which]: { ...s[which], ratio: Number(v) } })} items={RATIOS} />
    </Field>
  );

  return (
    <div className="flex flex-wrap items-start gap-6">
      <Main label="Sizes">
        <Segmented
          label="Show"
          className="max-w-72"
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: "All sizes" },
            { value: "page", label: "On a page" },
          ]}
        />
        {s.fluid && <Range label="Screen width" value={at} min={s.from} max={s.to} step={10} unit="px" onChange={setWidth} />}
        <div className="max-h-[740px] overflow-auto rounded-xl border border-border bg-background p-5" tabIndex={0} role="group" aria-label="Preview">
          {view === "list" ? (
            <ul className="flex flex-col">
              {[...sizes].reverse().map((z) => {
                const now = sizeAt(z, at, s);
                return (
                  <li key={z.name} className="grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-4 py-1.5">
                    <span>
                      <span className="block font-mono text-[13px] font-semibold">{z.name}</span>
                      <span className="text-[12.5px] tabular-nums text-muted-foreground">{+now.toFixed(1)}px</span>
                    </span>
                    <span className="truncate font-semibold leading-tight tracking-tight" style={{ fontSize: now }}>
                      {text || " "}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="max-w-[660px] leading-normal">
              <p className="text-muted-foreground" style={{ fontSize: px("sm") }}>
                Saturday walks
              </p>
              <p className="my-[0.35em] font-semibold leading-[1.15] tracking-tight wrap-anywhere" style={{ fontSize: px("4xl") }}>
                {text || " "}
              </p>
              <p className="text-muted-foreground" style={{ fontSize: px("lg") }}>
                A two-hour loop that starts and ends at the old bridge.
              </p>
              <p className="mb-[0.4em] mt-[1.2em] font-semibold leading-[1.15] tracking-tight" style={{ fontSize: px("xl") }}>
                Getting there
              </p>
              <p style={{ fontSize: px("base") }}>Take the first bus and get off at the mill. The path starts behind the car park, and it&apos;s flat the whole way. Bring water, because the kiosk opens at ten.</p>
              <p className="mt-3 text-muted-foreground" style={{ fontSize: px("sm") }}>
                Last checked in May.
              </p>
            </div>
          )}
        </div>
        <CodeOut
          title="Code"
          code={scaleCode(sizes, format)}
          label="Copy the code"
          aside={
            <Segmented
              label="Code for"
              className="w-auto min-w-64"
              value={format}
              onChange={setFormat}
              options={[
                { value: "css", label: "CSS" },
                { value: "tailwind", label: "Tailwind" },
                { value: "sass", label: "Sass" },
              ]}
            />
          }
        />
      </Main>
      <Settings label="Scale settings">
        <Block>
          <Segmented
            label="How sizes behave"
            value={s.fluid ? "fluid" : "fixed"}
            onChange={(v) => set({ fluid: v === "fluid" })}
            options={[
              { value: "fluid", label: "Fluid" },
              { value: "fixed", label: "Fixed" },
            ]}
          />
        </Block>
        <Section title={s.fluid ? "On a phone" : "Text"}>
          <CountRow id="ts-b0" label="Body text" value={s.small.base} min={10} max={28} unit="px" onChange={(base) => set({ small: { ...s.small, base } })} />
          {ratio("small", s.fluid ? "Step between sizes on a phone" : "Step between sizes")}
          {s.fluid && <CountRow id="ts-from" label="From width" value={s.from} min={240} max={s.to - APART} step={20} unit="px" onChange={(from) => set({ from })} />}
        </Section>
        {s.fluid && (
          <Section title="On a desktop">
            <CountRow id="ts-b1" label="Body text" name="Body text on a desktop" value={s.large.base} min={10} max={32} unit="px" onChange={(base) => set({ large: { ...s.large, base } })} />
            {ratio("large", "Step between sizes on a desktop")}
            <CountRow id="ts-to" label="To width" value={s.to} min={s.from + APART} max={2400} step={20} unit="px" onChange={(to) => set({ to })} />
          </Section>
        )}
        <Section title="How many">
          <CountRow id="ts-up" label="Larger sizes" value={s.up} min={1} max={8} onChange={(up) => set({ up })} />
          <CountRow id="ts-down" label="Smaller sizes" value={s.down} min={0} max={3} onChange={(down) => set({ down })} />
        </Section>
        <Block>
          <Field id="ts-text" label="Try your words">
            <Input id="ts-text" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} />
          </Field>
          {scaleNotes(sizes).map((n) => (
            <Note key={n} tone="warn">
              {n}
            </Note>
          ))}
        </Block>
      </Settings>
    </div>
  );
}
