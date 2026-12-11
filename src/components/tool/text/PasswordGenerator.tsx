"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { entropyBits, generatePassword, type PasswordOptions, strength } from "@/lib/text/password";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";

const KINDS: { key: "lower" | "upper" | "digits" | "symbols"; label: string; sample: string }[] = [
  { key: "lower", label: "Lower case", sample: "abc" },
  { key: "upper", label: "Upper case", sample: "ABC" },
  { key: "digits", label: "Numbers", sample: "123" },
  { key: "symbols", label: "Symbols", sample: "!@#" },
];
const BARS = ["bg-destructive", "bg-amber-500", "bg-success", "bg-success"];

export function PasswordGenerator() {
  const [o, setO] = useState<PasswordOptions>({ length: 20, lower: true, upper: true, digits: true, symbols: true, noLookAlikes: false });
  const [password, setPassword] = useState("");
  const make = useCallback(() => setPassword(generatePassword(o)), [o]);
  // Made in the browser only, after the page loads, so the password never appears in the page's HTML.
  useEffect(make, [make]);

  const bits = entropyBits(o);
  const s = strength(bits);
  const kinds = KINDS.filter((k) => o[k.key]).length;

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="Password" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <output aria-label="Your password" aria-live="polite" className="block min-h-16 break-all rounded-xl bg-surface px-4 py-4 font-mono text-xl leading-relaxed sm:text-2xl">
          {password || <span className="text-muted-foreground">Pick at least one kind of character</span>}
        </output>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" onClick={make} disabled={!kinds}>
            <RefreshCw /> New password
          </Button>
          <CopyButton text={password} label="Copy the password" className="h-11 px-4 text-sm" />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-semibold">{kinds ? s.label : "No password"}</span>
            <span className="text-muted-foreground">{Math.round(bits)} bits of randomness</span>
          </div>
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn("h-1.5 rounded-full", kinds && i <= s.level ? BARS[s.level] : "bg-muted")} />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Made with your browser&apos;s secure random numbers. It isn&apos;t saved or sent anywhere.</p>
        </div>
      </section>

      <aside aria-label="Password settings" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <Section title="Length" aside={<span className="font-mono text-sm">{o.length}</span>}>
          <Slider aria-label="Length" min={6} max={64} step={1} value={[o.length]} onValueChange={([v]) => setO({ ...o, length: v })} />
        </Section>
        <Section title="Use">
          {KINDS.map((k) => (
            <div key={k.key} className="flex items-center justify-between gap-3">
              <Label htmlFor={`pw-${k.key}`}>
                {k.label} <span className="font-mono text-xs text-muted-foreground">{k.sample}</span>
              </Label>
              <Switch id={`pw-${k.key}`} checked={o[k.key]} onCheckedChange={(v) => setO({ ...o, [k.key]: v })} />
            </div>
          ))}
          <div className="flex items-center justify-between gap-3">
            <span className="flex flex-col gap-0.5">
              <Label htmlFor="pw-alike">Leave out look-alikes</Label>
              <span className="text-xs text-muted-foreground">No I, l, 1, O, 0 or o. Easier to read aloud or type.</span>
            </span>
            <Switch id="pw-alike" checked={o.noLookAlikes} onCheckedChange={(v) => setO({ ...o, noLookAlikes: v })} />
          </div>
        </Section>
      </aside>
    </div>
  );
}
