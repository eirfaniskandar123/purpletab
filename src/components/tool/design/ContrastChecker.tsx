"use client";

import { ArrowUpDown, Check, Star, Wand, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { contrastChecks, contrastRatio, fixContrast } from "@/lib/design/css";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";

export function ContrastChecker() {
  const [fg, setFg] = useState("#6b7280");
  const [bg, setBg] = useState("#ffffff");
  const ratio = contrastRatio(fg, bg);
  const checks = contrastChecks(fg, bg);
  const aa = checks.find((c) => c.id === "aa")!.pass;
  const aaa = checks.find((c) => c.id === "aaa")!.pass;
  const fixAa = aa ? null : fixContrast(fg, bg, 4.5);
  const fixAaa = aaa ? null : fixContrast(fg, bg, 7);
  const verdict = aaa ? "Great for any text" : aa ? "Good for text" : checks.find((c) => c.id === "aa-large")!.pass ? "Large text only" : "Too faint for text";

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="Contrast result" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-2xl border border-border bg-card p-5">
        <div aria-label="Preview" role="img" className="flex flex-col gap-3 rounded-xl border border-border p-6" style={{ background: bg, color: fg }}>
          <span className="text-2xl font-semibold leading-tight">Large text, 24 pixels</span>
          <span className="text-[15px] leading-relaxed">Normal text like this paragraph needs more contrast than headings, because thin small letters are harder to read.</span>
          <span className="flex items-center gap-3">
            <span className="rounded-lg border-2 px-3 py-1.5 text-sm font-semibold" style={{ borderColor: fg }}>
              Button
            </span>
            <Star className="size-5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Contrast ratio</p>
            <output aria-label="Contrast ratio" className="text-4xl font-semibold tracking-tight tabular-nums">
              {ratio.toFixed(2)} : 1
            </output>
          </div>
          <p className={cn("rounded-full px-3 py-1 text-sm font-semibold", aa ? "bg-success/15 text-success" : "bg-destructive/12 text-destructive")}>{verdict}</p>
        </div>

        <ul aria-label="WCAG checks" className="grid gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-sm">
              <span>
                {c.label} <span className="text-muted-foreground">· {c.need} : 1</span>
              </span>
              <span className={cn("flex items-center gap-1 font-semibold", c.pass ? "text-success" : "text-destructive")}>
                {c.pass ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
                {c.pass ? "Pass" : "Fail"}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Large text means 24 pixels and up, or about 19 pixels and up in bold. The ratio isn&apos;t rounded up, so 4.49 is a fail for 4.5.
        </p>
      </section>

      <aside aria-label="Contrast settings" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <Section title="Colours">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">Text</span>
            <ColourField label="Text colour" value={fg} onChange={setFg} />
          </div>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => {
              setFg(bg);
              setBg(fg);
            }}
          >
            <ArrowUpDown /> Swap
          </Button>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">Background</span>
            <ColourField label="Background colour" value={bg} onChange={setBg} />
          </div>
        </Section>
        {(fixAa || fixAaa) && (
          <Section title="Fix it" hint="The closest text colour that passes. Only the lightness changes, so it stays the same colour family.">
            {[
              { hex: fixAa, label: "AA" },
              { hex: fixAaa, label: "AAA" },
            ].map(
              (f) =>
                f.hex && (
                  <div key={f.label} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm">
                      <span className="size-6 rounded-md border border-border" style={{ background: f.hex }} aria-hidden="true" />
                      <span className="font-mono">{f.hex}</span>
                      <span className="text-muted-foreground">for {f.label}</span>
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setFg(f.hex!)} aria-label={`Use ${f.hex} for ${f.label}`}>
                      <Wand /> Use
                    </Button>
                  </div>
                ),
            )}
          </Section>
        )}
      </aside>
    </div>
  );
}
