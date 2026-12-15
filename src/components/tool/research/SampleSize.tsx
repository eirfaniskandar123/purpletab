"use client";

import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { compareSample, surveySample } from "@/lib/research/sample";

const fmt = (n: number) => n.toLocaleString("en");
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;

const CONFIDENCE = [
  { value: "90", label: "90%" },
  { value: "95", label: "95%" },
  { value: "99", label: "99%" },
];

function Row({ label, value, hint, children }: { label: string; value?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        {value && <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">{value}</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SampleSize() {
  const [mode, setMode] = useState<"survey" | "compare">("survey");
  const [conf, setConf] = useState("95");
  // Survey
  const [margin, setMargin] = useState(5);
  const [prop, setProp] = useState(50);
  const [pop, setPop] = useState("");
  const [rate, setRate] = useState(100);
  // Compare
  const [base, setBase] = useState(10);
  const [lift, setLift] = useState(2);
  const [power, setPower] = useState("80");

  const confidence = Number(conf) / 100;
  const population = Math.floor(Number(pop)) || null;
  const survey = surveySample({ confidence, margin: margin / 100, proportion: prop / 100, population, responseRate: rate / 100 });
  const perGroup = compareSample({ baseline: base / 100, lift: lift / 100, confidence, power: Number(power) / 100 });
  const target = Math.min(99.9, base + lift);

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="What are you planning?"
        value={mode}
        className="motion-enter sm:w-96"
        options={[
          { value: "survey", label: "A survey" },
          { value: "compare", label: "Compare two groups" },
        ]}
        onChange={setMode}
      />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Settings" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-2xl border border-border bg-card p-5">
          <Row label="Confidence" hint={mode === "survey" ? "How sure you want to be. 95% is the usual choice." : "95% is the usual choice, the same as a 5% significance level."}>
            <Segmented label="Confidence" value={conf} options={CONFIDENCE} onChange={setConf} />
          </Row>
          {mode === "survey" ? (
            <>
              <Row label="Margin of error" value={`±${pct(margin)}`} hint="How close to the true answer your result should be. Smaller needs more answers.">
                <Slider aria-label="Margin of error" min={1} max={10} step={0.5} value={[margin]} onValueChange={([v]) => setMargin(v)} />
              </Row>
              <Row label="Expected answer" value={pct(prop)} hint="The share you expect to answer yes. Leave it at 50% if you don't know: it gives the safest size.">
                <Slider aria-label="Expected answer" min={5} max={95} step={5} value={[prop]} onValueChange={([v]) => setProp(v)} />
              </Row>
              <Row label="Population size" hint="Everyone you could ask, like 1,200 staff. Leave it empty for a large or unknown group.">
                <Input
                  aria-label="Population size"
                  inputMode="numeric"
                  value={pop}
                  placeholder="Large or unknown"
                  onChange={(e) => setPop(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="h-10 tabular-nums"
                />
              </Row>
              <Row label="Response rate" value={pct(rate)} hint="The share of people you ask who will answer. Online surveys often get 10 to 30%.">
                <Slider aria-label="Response rate" min={5} max={100} step={5} value={[rate]} onValueChange={([v]) => setRate(v)} />
              </Row>
            </>
          ) : (
            <>
              <Row label="Rate now" value={pct(base)} hint="What you have today, like a 10% sign-up rate.">
                <Slider aria-label="Rate now" min={1} max={90} step={1} value={[base]} onValueChange={([v]) => setBase(v)} />
              </Row>
              <Row label="Smallest change to find" value={`+${pct(lift)}`} hint="In percentage points. Smaller changes need many more people.">
                <Slider aria-label="Smallest change to find" min={0.5} max={20} step={0.5} value={[lift]} onValueChange={([v]) => setLift(v)} />
              </Row>
              <Row label="Power" hint="The chance of finding a real change of that size. 80% is the usual choice.">
                <Segmented
                  label="Power"
                  value={power}
                  options={[
                    { value: "80", label: "80%" },
                    { value: "90", label: "90%" },
                  ]}
                  onChange={setPower}
                />
              </Row>
            </>
          )}
        </section>

        <aside aria-label="Result" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-2xl border border-border bg-card p-5" aria-live="polite">
          {mode === "survey" ? (
            <>
              <p className="text-sm text-muted-foreground">You need</p>
              <p className="text-5xl font-semibold tabular-nums tracking-tight">{fmt(survey.sample)}</p>
              <p className="text-sm font-medium">answers</p>
              {survey.invite > survey.sample && (
                <p className="rounded-lg bg-muted p-3 text-sm">
                  Ask <strong className="tabular-nums">{fmt(survey.invite)}</strong> people to get that many at a {pct(rate)} response rate.
                </p>
              )}
              <p className="text-sm leading-relaxed text-muted-foreground">
                With {fmt(survey.sample)} answers you can be {conf}% sure the true figure is within ±{pct(margin)} of what you find
                {population ? `, out of ${fmt(population)} people` : ""}.
              </p>
              {population && survey.sample >= population * 0.5 && <p className="text-xs text-muted-foreground">That is most of the group, so asking everyone may be simpler.</p>}
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">You need</p>
              <p className="text-5xl font-semibold tabular-nums tracking-tight">{Number.isFinite(perGroup) ? fmt(perGroup) : "—"}</p>
              <p className="text-sm font-medium">in each group</p>
              {Number.isFinite(perGroup) && (
                <p className="rounded-lg bg-muted p-3 text-sm">
                  <strong className="tabular-nums">{fmt(perGroup * 2)}</strong> in all, split evenly between the two versions.
                </p>
              )}
              <p className="text-sm leading-relaxed text-muted-foreground">
                Enough to find a change from {pct(base)} to {pct(target)}, {power}% of the time, at {conf}% confidence.
              </p>
            </>
          )}
          <p className="border-t border-border pt-3 text-xs text-muted-foreground">
            {mode === "survey" ? "Worked out with Cochran's formula, corrected for the population size." : "Worked out for a two-sided test of two proportions."} A guide for planning, not a
            replacement for a statistician on a big study.
          </p>
        </aside>
      </div>
    </div>
  );
}
