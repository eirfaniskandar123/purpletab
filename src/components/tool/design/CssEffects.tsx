"use client";

import { Dices } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Field } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { blobShape, EFFECT_START, type EffectId, type EffectSettings, effectCss, readable } from "@/lib/design/effects";
import { Section } from "@/tools/image-tools";
import { CodeOut, ColourRow, Main, Range, Settings, SwitchRow, tileButton } from "./parts";

const PHOTO =
  "radial-gradient(circle at 22% 28%,#ffd166 0 12%,transparent 13%),radial-gradient(circle at 76% 70%,#ef476f 0 18%,transparent 19%),radial-gradient(circle at 70% 18%,#fff 0 6%,transparent 7%),linear-gradient(160deg,#118ab2,#06d6a0)";
const PLAIN = "#f8f9fb";

interface Effect {
  id: EffectId;
  name: string;
  line: string;
  use: string;
  /** The small picture on its button: what's behind, and the shape. */
  back: string;
  mini: CSSProperties;
}
const EFFECTS: Effect[] = [
  {
    id: "glass",
    name: "Glass",
    line: "A see-through panel that blurs what's behind it.",
    use: "A card or a bar over a photo.",
    back: "linear-gradient(120deg,#118ab2,#06d6a0 60%,#ffd166)",
    mini: { background: "rgb(255 255 255 / .4)", border: "1px solid rgb(255 255 255 / .7)" },
  },
  {
    id: "soft",
    name: "Soft",
    line: "Looks pressed out of the page, with one light and one dark shadow.",
    use: "Switches and music players.",
    back: "#e6e9ef",
    mini: { background: "#e6e9ef", boxShadow: "3px 3px 6px #c3c6cb,-3px -3px 6px #fff" },
  },
  {
    id: "glow",
    name: "Glow",
    line: "Coloured light around a button.",
    use: "The main button on a dark page.",
    back: "#12151b",
    mini: { background: "#f25a18", boxShadow: "0 0 14px #f25a18" },
  },
  {
    id: "edge",
    name: "Gradient border",
    line: "A two-colour edge that follows rounded corners.",
    use: "One card that should stand out, like a featured plan.",
    back: PLAIN,
    mini: { border: "2px solid transparent", background: "linear-gradient(#fff,#fff) padding-box,linear-gradient(120deg,#f25a18,#7c5cff) border-box" },
  },
  { id: "ink", name: "Gradient text", line: "Two colours across a heading.", use: "One short heading. Long text gets hard to read.", back: PLAIN, mini: {} },
  {
    id: "loading",
    name: "Loading",
    line: "A grey shape with light moving across it while content loads.",
    use: "Cards and lists that take a moment to load.",
    back: PLAIN,
    mini: { background: "linear-gradient(100deg,#dfe3e9 35%,#fff 50%,#dfe3e9 65%)" },
  },
  {
    id: "lift",
    name: "Hover lift",
    line: "A card that rises a little under the mouse. Point at it to see.",
    use: "Cards people can click.",
    back: PLAIN,
    mini: { background: "#fff", boxShadow: "0 8px 12px -5px rgb(15 23 42 / .35)", transform: "translateY(-3px)" },
  },
  {
    id: "blob",
    name: "Blob",
    line: "A soft uneven shape, made with corners only.",
    use: "Behind a photo or an icon.",
    back: PLAIN,
    mini: { background: "#f5b301", borderRadius: "58% 42% 38% 62% / 46% 58% 42% 54%", width: 34, height: 34 },
  },
];

/** The example's own look, so only the effect is in the CSS people copy. */
const BASE = `:host { display: grid; place-items: center; width: 100%; height: 100%; font: 16px/1.5 var(--font-onest), system-ui, sans-serif; color: #12161d; }
* { box-sizing: border-box; }
p { margin: 6px 0 0; }
b { font-size: 18px; }
.glass, .edge { width: min(320px, 80%); padding: 26px; }
.soft { width: 150px; height: 150px; display: grid; place-items: center; font-weight: 600; }
.glow { border: 0; border-radius: 12px; padding: 15px 30px; font: 600 17px var(--font-onest), system-ui, sans-serif; }
.ink { margin: 0; padding: 0 20px; font-size: clamp(32px, 7vw, 60px); line-height: 1.15; font-weight: 700; letter-spacing: -0.02em; text-align: center; overflow-wrap: anywhere; }
.rows { width: min(340px, 80%); display: grid; gap: 12px; }
.lift { display: block; width: min(300px, 80%); padding: 26px; background: #fff; border: 1px solid #dfe3e8; border-radius: 16px; cursor: pointer; outline-offset: 4px; }
.blob { width: 230px; height: 230px; }`;

/** The example runs in a box of its own (a shadow root), so the site's styles can't change how the CSS looks. */
function Preview({ css, children, background }: { css: string; children: ReactNode; background: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  useEffect(() => {
    const h = host.current;
    if (h) setRoot(h.shadowRoot ?? h.attachShadow({ mode: "open" }));
  }, []);
  return (
    <div role="group" aria-label="Preview" className="h-[300px] overflow-hidden rounded-xl border border-border sm:h-[360px]" style={{ background }}>
      <div ref={host} className="size-full" />
      {root &&
        createPortal(
          <>
            <style>{`${BASE}\n${css}`}</style>
            {children}
          </>,
          root,
        )}
    </div>
  );
}

export function CssEffects() {
  const [id, setId] = useState<EffectId>("glass");
  const [all, setAll] = useState<EffectSettings>(EFFECT_START);
  const fx = EFFECTS.find((e) => e.id === id)!;
  const set = <K extends EffectId>(k: K, patch: Partial<EffectSettings[K]>) => setAll((a) => ({ ...a, [k]: { ...a[k], ...patch } }));
  const css = effectCss(id, all[id]);
  const { glass, soft, glow, edge, ink, loading, lift, blob } = all;

  const example: Record<EffectId, ReactNode> = {
    glass: (
      <div className="glass">
        <b>Weekend plan</b>
        <p>Two walks, one market and a long lunch.</p>
      </div>
    ),
    soft: (
      <div className="soft" style={{ color: readable(soft.colour) }}>
        Play
      </div>
    ),
    glow: (
      <button type="button" className="glow">
        Start now
      </button>
    ),
    edge: (
      <div className="edge" style={{ color: readable(edge.inside) }}>
        <b>Team plan</b>
        <p>Everything in Solo, for up to ten people.</p>
      </div>
    ),
    ink: <div className="ink">{ink.text || "Your words"}</div>,
    loading: (
      <div className="rows">
        <div className="loading" style={{ height: 130 }} />
        <div className="loading" style={{ height: 16, width: "70%" }} />
        <div className="loading" style={{ height: 16 }} />
        <div className="loading" style={{ height: 16, width: "45%" }} />
      </div>
    ),
    lift: (
      <div className="lift" role="group" aria-label="Example card" tabIndex={0}>
        <b>Point at me</b>
        <p>The card moves up and its shadow grows.</p>
      </div>
    ),
    blob: <div className="blob" />,
  };

  const controls: Record<EffectId, ReactNode> = {
    glass: (
      <>
        <Range label="Blur" value={glass.blur} min={0} max={40} unit="px" onChange={(blur) => set("glass", { blur })} />
        <Range label="Tint" value={glass.tint} min={0} max={80} unit="%" onChange={(tint) => set("glass", { tint })} />
        <Range label="Corners" value={glass.radius} min={0} max={40} unit="px" onChange={(radius) => set("glass", { radius })} />
        <ColourRow label="Colour" value={glass.colour} onChange={(colour) => set("glass", { colour })} />
      </>
    ),
    soft: (
      <>
        <ColourRow label="Colour" value={soft.colour} onChange={(colour) => set("soft", { colour })} />
        <Range label="Depth" value={soft.depth} min={3} max={24} unit="px" onChange={(depth) => set("soft", { depth })} />
        <Range label="Corners" value={soft.radius} min={0} max={60} unit="px" onChange={(radius) => set("soft", { radius })} />
        <SwitchRow id="fx-pressed" label="Pressed in" checked={soft.pressed} onChange={(pressed) => set("soft", { pressed })} />
      </>
    ),
    glow: (
      <>
        <ColourRow label="Colour" value={glow.colour} onChange={(colour) => set("glow", { colour })} />
        <Range label="Size" value={glow.size} min={6} max={60} unit="px" onChange={(size) => set("glow", { size })} />
        <SwitchRow id="fx-pulse" label="Pulse slowly" checked={glow.pulse} onChange={(pulse) => set("glow", { pulse })} />
      </>
    ),
    edge: (
      <>
        <ColourRow label="From" name="From colour" value={edge.from} onChange={(from) => set("edge", { from })} />
        <ColourRow label="To" name="To colour" value={edge.to} onChange={(to) => set("edge", { to })} />
        <ColourRow label="Inside" name="Inside colour" value={edge.inside} onChange={(inside) => set("edge", { inside })} />
        <Range label="Width" value={edge.width} min={1} max={10} unit="px" onChange={(width) => set("edge", { width })} />
        <Range label="Corners" value={edge.radius} min={0} max={40} unit="px" onChange={(radius) => set("edge", { radius })} />
        <Range label="Direction" value={edge.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => set("edge", { angle })} />
      </>
    ),
    ink: (
      <>
        <Field id="fx-words" label="Try your words">
          <Input id="fx-words" value={ink.text} maxLength={80} onChange={(e) => set("ink", { text: e.target.value })} />
        </Field>
        <ColourRow label="From" name="From colour" value={ink.from} onChange={(from) => set("ink", { from })} />
        <ColourRow label="To" name="To colour" value={ink.to} onChange={(to) => set("ink", { to })} />
        <Range label="Direction" value={ink.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => set("ink", { angle })} />
      </>
    ),
    loading: (
      <>
        <ColourRow label="Colour" value={loading.colour} onChange={(colour) => set("loading", { colour })} />
        <Range label="Time for one sweep" value={loading.seconds} min={0.6} max={4} step={0.1} unit="s" onChange={(seconds) => set("loading", { seconds: +seconds.toFixed(1) })} />
        <Range label="Corners" value={loading.radius} min={0} max={30} unit="px" onChange={(radius) => set("loading", { radius })} />
      </>
    ),
    lift: (
      <>
        <Range label="Lift" value={lift.up} min={1} max={20} unit="px" onChange={(up) => set("lift", { up })} />
        <Range label="Shadow" value={lift.shadow} min={4} max={50} unit="px" onChange={(shadow) => set("lift", { shadow })} />
        <Range label="Time" value={lift.ms} min={80} max={600} step={20} unit="ms" onChange={(ms) => set("lift", { ms })} />
      </>
    ),
    blob: (
      <>
        <Button variant="outline" onClick={() => set("blob", { shape: blobShape() })}>
          <Dices /> New shape
        </Button>
        <ColourRow label="Colour" value={blob.colour} onChange={(colour) => set("blob", { colour })} />
        <SwitchRow id="fx-move" label="Move slowly" checked={blob.move} onChange={(move) => set("blob", { move })} />
      </>
    ),
  };

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Effect" className="grid grid-cols-4 gap-2.5 lg:grid-cols-8">
        {EFFECTS.map((e) => (
          <button key={e.id} type="button" aria-pressed={e.id === id} onClick={() => setId(e.id)} className={tileButton}>
            <span aria-hidden="true" className="grid h-12 w-full place-items-center overflow-hidden rounded-lg" style={{ background: e.back }}>
              {e.id === "ink" ? (
                <span className="bg-clip-text text-xl font-bold text-transparent" style={{ backgroundImage: "linear-gradient(90deg,#f25a18,#c026d3)" }}>
                  Aa
                </span>
              ) : (
                <span className="h-6 w-[34px] rounded-md" style={e.mini} />
              )}
            </span>
            <span className="leading-tight">{e.name}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <Main label="Result">
          <Preview css={css} background={id === "glass" ? PHOTO : id === "glow" ? "#12151b" : id === "soft" ? soft.colour : PLAIN}>
            {example[id]}
          </Preview>
          <CodeOut title="CSS" code={css} label="Copy the CSS" />
        </Main>
        <Settings label="Effect settings">
          <Section title={fx.name} hint={fx.line}>
            <div className="flex flex-col gap-4 pt-1">{controls[id]}</div>
          </Section>
          <Section title="Good for" hint={fx.use}>
            {null}
          </Section>
        </Settings>
      </div>
    </div>
  );
}
