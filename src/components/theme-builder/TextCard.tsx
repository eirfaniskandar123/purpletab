"use client";

import { Upload } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { UI_FONTS, fontLabel, fontStack, type UiFontId } from "@/lib/ui-theme/settings";
import { Chip } from "./card/Chip";
import { ChipGroup } from "./card/ChipGroup";
import { Choice, Lead, Section } from "./card/Parts";
import { ThemeCard, type CardDetails } from "./card/ThemeCard";
import { FontUpload, usePageFont } from "./FontUpload";
import { Hint } from "./controls";
import type { Builder } from "./useBuilder";

const FONT_NOTE: Partial<Record<UiFontId, string>> = {
  inherit: "Whatever font your page already has",
  system: "The device's own font, nothing to download",
  geist: "Clean and technical",
  inter: "Neutral and very readable",
  "dm-sans": "Friendly and geometric",
  "plus-jakarta-sans": "Modern, a little rounded",
  "ibm-plex-sans": "Sturdy and a little serious",
  nunito: "Soft and rounded",
  figtree: "Warm and clear",
};
const SIZES: [number, string, string][] = [
  [14, "14px", "Compact, fits more on screen"],
  [15, "15px", "Comfortable for most apps"],
  [16, "16px", "Bootstrap's own size"],
];
const WEIGHTS: [number, string, string][] = [
  [600, "Semibold", "Clear headings"],
  [700, "Bold", "Strong headings"],
  [800, "Extra bold", "Very strong headings"],
];

/** Step 3. Fonts and sizes as chips; click one and its details slide in. */
export function TextCard({ b, left }: { b: Builder; left: ReactNode }) {
  const s = b.settings;
  const [sel, setSel] = useState<string | null>(null);
  const toggle = (k: string) => setSel(sel === k ? null : k);
  usePageFont(s.font === "custom" ? b.fontFiles : null);
  // The site's own copies of the fonts, so the list can show each one in its own face.
  useEffect(() => {
    if (document.getElementById("pt-fonts")) return;
    const l = document.createElement("link");
    l.id = "pt-fonts";
    l.rel = "stylesheet";
    l.href = "/vendor/fonts/fonts.css";
    document.head.appendChild(l);
  }, []);
  const stack = fontStack(s) ?? "var(--font-sans, ui-sans-serif, system-ui, sans-serif)";
  const ids = (Object.keys(UI_FONTS) as UiFontId[]).filter((id) => id !== "custom" || s.customFont);

  let details: CardDetails | null = null;
  if (sel === "font") {
    details = {
      key: sel,
      title: "Body font",
      sub: "One font for the whole interface.",
      lead: <Lead><span style={{ fontFamily: stack }}>Aa</span></Lead>,
      body: (
        <>
          <div role="group" aria-label="Body font" className="flex flex-col gap-2">
            {ids.map((id) => (
              <Choice
                key={id}
                selected={s.font === id}
                onClick={() => b.update({ font: id })}
                title={id === "custom" && s.customFont ? `${s.customFont.family} (your font)` : UI_FONTS[id].label}
                desc={id === "custom" ? "Uploaded from your computer" : FONT_NOTE[id]}
                titleStyle={{ fontFamily: fontStack({ ...s, font: id }) ?? undefined }}
              />
            ))}
          </div>
          <Hint>
            {s.font === "inherit"
              ? "Components use whatever font your page already has, and nothing is downloaded."
              : s.font === "custom"
                ? "Your font's files stay on your computer. ui.css loads them from a fonts folder next to it; the Export step shows where they go."
                : UI_FONTS[s.font].google
                  ? "The file loads the font from Google Fonts with one @import at the top."
                  : "Uses the device's own font, so nothing is downloaded."}
          </Hint>
        </>
      ),
    };
  } else if (sel === "own") {
    details = {
      key: sel,
      title: "Your own font",
      sub: "Use a font that isn't in the list.",
      lead: <Lead><Upload className="size-5" /></Lead>,
      body: <FontUpload b={b} />,
    };
  } else if (sel === "size") {
    const rows: [string, number, string][] = [["xs", 0.8, "Helper text"], ["sm", 0.875, "Labels and badges"], ["base", 1, "Body text and fields"], ["lg", 1.125, "Card titles"], ["2xl", 1.75, "Page titles"]];
    details = {
      key: sel,
      title: "Base size",
      sub: "Every text size grows from this one.",
      lead: <Lead>{s.base}</Lead>,
      body: (
        <>
          <div role="group" aria-label="Base size" className="flex flex-col gap-2">
            {SIZES.map(([v, t, d]) => (
              <Choice key={v} selected={s.base === v} onClick={() => b.update({ base: v })} title={t} desc={d} />
            ))}
          </div>
          <Section title="How it looks">
            <div className="flex flex-col gap-1 overflow-hidden rounded-xl bg-white p-3 text-zinc-900" style={{ fontFamily: stack }}>
              {rows.map(([k, f, t]) => (
                <div key={k} className="flex items-baseline gap-3 whitespace-nowrap">
                  <span className="w-16 shrink-0 font-mono text-[11px] text-zinc-500">
                    {k} · {Math.round(s.base * f)}px
                  </span>
                  <span className="truncate" style={{ fontSize: s.base * f, fontWeight: f >= 1.125 ? s.headWeight : 400 }}>
                    {t}
                  </span>
                </div>
              ))}
            </div>
          </Section>
        </>
      ),
    };
  } else if (sel === "weight") {
    details = {
      key: sel,
      title: "Heading weight",
      sub: "How heavy headings look.",
      lead: <Lead><span style={{ fontWeight: s.headWeight }}>H</span></Lead>,
      body: (
        <div role="group" aria-label="Heading weight" className="flex flex-col gap-2">
          {WEIGHTS.map(([v, t, d]) => (
            <Choice key={v} selected={s.headWeight === v} onClick={() => b.update({ headWeight: v })} title={t} desc={d} titleStyle={{ fontWeight: v, fontFamily: stack }} />
          ))}
        </div>
      ),
    };
  }

  return (
    <ThemeCard label="Text" left={left} details={details} onClose={() => setSel(null)}>
      <p className="text-sm text-muted-foreground">Click an item to change it. The preview updates as you go.</p>
      <ChipGroup title="Fonts" note="The typeface for your text">
        <Chip id="font" label="Body font" value={fontLabel(s)} lead={<span style={{ fontFamily: stack }}>Aa</span>} selected={sel === "font"} onClick={() => toggle("font")} />
        <Chip id="own" add selected={sel === "own"} label="Add your own font" onClick={() => toggle("own")} />
      </ChipGroup>
      <ChipGroup title="Sizes" note="How big and how heavy">
        <Chip id="size" label="Base size" value={`${s.base}px`} lead={s.base} selected={sel === "size"} onClick={() => toggle("size")} />
        <Chip id="weight" label="Heading weight" value={WEIGHTS.find((w) => w[0] === s.headWeight)?.[1] ?? String(s.headWeight)} lead={<span style={{ fontWeight: s.headWeight }}>H</span>} selected={sel === "weight"} onClick={() => toggle("weight")} />
      </ChipGroup>
    </ThemeCard>
  );
}
