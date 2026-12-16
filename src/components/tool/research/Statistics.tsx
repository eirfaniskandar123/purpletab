"use client";

import { Download, FileUp } from "lucide-react";
import { useCallback, useDeferredValue, useRef, useState } from "react";
import { CopyMain, Field, Note } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { decodeText, parseCsv, writeCsv } from "@/lib/data/csv";
import { downloadBlob } from "@/lib/image/process";
import { compare, effectWord, parseNumbers, type Summary, summarise } from "@/lib/research/stats";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { BoxPlots, Histogram } from "./StatsChart";

const SAMPLE = "12.4, 15.1, 9.8, 14.2, 18.9, 11.3, 13.7, 16.4\n10.9, 14.8, 13.1, 12.6, 17.2, 15.9, 11.8, 13.4\n31.5, 14.1, 12.2, 16.8, 13.9, 15.3, 10.4, 14.6";
const SAMPLE_B = "11.2, 12.8, 9.1, 12.5, 15.4, 10.6, 12.1, 13.9\n9.7, 13.2, 11.4, 11.9, 14.6, 13.8, 10.2, 12.7\n12.9, 13.1, 11.0, 14.2, 12.4, 13.6, 9.9, 12.3";
const MAX = 50 * 1024 * 1024;

type Mode = "one" | "two";
type Col = { name: string; text: string; count: number };

const CONF = [
  { value: "0.9", label: "90%" },
  { value: "0.95", label: "95%" },
  { value: "0.99", label: "99%" },
];
const DEC = ["0", "1", "2", "3"].map((v) => ({ value: v, label: v }));

const pText = (p: number) => (p < 0.001 ? "below 0.001" : p.toFixed(3));

function Figs({ items }: { items: [string, string, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {items.map(([label, value, sub]) => (
        <div key={label} className="rounded-xl border border-border bg-surface px-3 py-2.5">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          <p className="text-xs text-muted-foreground">{sub}</p>
        </div>
      ))}
    </div>
  );
}

function ColumnChips({ label, cols, value, onPick }: { label: string; cols: Col[]; value: string; onPick: (name: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {cols.map((c) => (
        <button
          key={c.name}
          type="button"
          aria-pressed={c.name === value}
          onClick={() => onPick(c.name)}
          className={cn(
            "rounded-full border px-2.5 py-0.5 text-[13px] transition-colors",
            c.name === value ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
          )}
        >
          {c.name} <span className="tabular-nums opacity-70">· {c.count}</span>
        </button>
      ))}
    </div>
  );
}

function Results({ rows }: { rows: [string, string, string?][] }) {
  return (
    <dl className="grid gap-x-7 sm:grid-cols-2">
      {rows.map(([k, v, hint]) => (
        <div key={k} className="flex items-start justify-between gap-3 border-t border-border py-2 text-sm">
          <dt>
            {k}
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
          </dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Statistics() {
  const [mode, setMode] = useState<Mode>("one");
  const [a, setA] = useState(SAMPLE);
  const [b, setB] = useState(SAMPLE_B);
  const [names, setNames] = useState<[string, string]>(["First set", "Second set"]);
  const [pop, setPop] = useState<"sample" | "pop">("sample");
  const [paired, setPaired] = useState<"apart" | "paired">("apart");
  const [conf, setConf] = useState("0.95");
  const [dec, setDec] = useState("2");
  const [chart, setChart] = useState<"hist" | "box">("hist");
  const [cols, setCols] = useState<Col[]>([]);
  const [picked, setPicked] = useState<[string, string]>(["", ""]);
  const [fileNote, setFileNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const da = useDeferredValue(a);
  const db = useDeferredValue(b);
  const confidence = Number(conf);
  const d = Number(dec);
  const fmt = (v: number) => (Number.isFinite(v) ? v.toLocaleString("en", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
  const pa = parseNumbers(da);
  const pb = parseNumbers(db);
  const sa = summarise(pa.nums, { population: pop === "pop", confidence });
  const sb = summarise(pb.nums, { population: pop === "pop", confidence });
  const two = mode === "two";
  const cmp = two && sa && sb ? compare(pa.nums, pb.nums, { paired: paired === "paired", confidence }) : null;
  const pc = `${Math.round(confidence * 100)}%`;

  const open = useCallback(async (f: File | undefined) => {
    if (!f) return;
    setFileNote("");
    if (f.size > MAX) return setFileNote(`${f.name} is over 50 MB. Open a smaller file.`);
    const text = decodeText(await f.arrayBuffer()).text;
    if (!/\.(csv|tsv)$/i.test(f.name)) {
      setCols([]);
      setA(text);
      return;
    }
    const t = parseCsv(text);
    const found: Col[] = t.headers
      .map((name, i) => {
        const cells = t.rows.map((r) => r[i] ?? "").filter((c) => c.trim() !== "");
        const nums = cells.filter((c) => parseNumbers(c).nums.length === 1 && !parseNumbers(c).skipped.length);
        return { name, text: nums.join("\n"), count: nums.length };
      })
      .filter((c) => c.count >= 2);
    if (!found.length) return setFileNote(`${f.name} has no column with numbers in it.`);
    setCols(found);
    setPicked([found[0].name, (found[1] ?? found[0]).name]);
    setA(found[0].text);
    setB((found[1] ?? found[0]).text);
    setNames([found[0].name, (found[1] ?? found[0]).name]);
  }, []);
  useHandoff(useCallback((files: File[]) => void open(files[0]), [open]));

  const pick = (i: 0 | 1, name: string) => {
    const c = cols.find((x) => x.name === name);
    if (!c) return;
    const nextPicked: [string, string] = [...picked];
    nextPicked[i] = name;
    setPicked(nextPicked);
    const nextNames: [string, string] = [...names];
    nextNames[i] = name;
    setNames(nextNames);
    (i === 0 ? setA : setB)(c.text);
  };

  const readHint = (p: { nums: number[]; skipped: string[] }) =>
    p.nums.length || p.skipped.length
      ? `${p.nums.length.toLocaleString("en")} numbers.${p.skipped.length ? ` Skipped ${p.skipped.length.toLocaleString("en")} that ${p.skipped.length === 1 ? "isn't a number" : "aren't numbers"}: ${p.skipped.slice(0, 3).join(", ")}${p.skipped.length > 3 ? "…" : ""}` : ""}`
      : "Separate them with commas, spaces or new lines.";

  // What to show and copy.
  const oneRows = (s: Summary): [string, string, string?][] => [
    ["Count", s.n.toLocaleString("en")],
    ["Sum", fmt(s.sum)],
    ["Smallest", fmt(s.min)],
    ["Largest", fmt(s.max)],
    ["Range", fmt(s.max - s.min), "largest minus smallest"],
    ["Average (mean)", fmt(s.mean)],
    ["Middle (median)", fmt(s.median)],
    ["Most common (mode)", s.modes.length ? s.modes.slice(0, 3).map(fmt).join(", ") + (s.modes.length > 3 ? "…" : "") : "None", s.modes.length ? undefined : "no value appears twice"],
    ["Standard deviation", fmt(s.sd), pop === "pop" ? "everyone (divides by n)" : "sample (divides by n − 1)"],
    ["Variance", fmt(s.variance)],
    ["Standard error", fmt(s.se), "how far the average might be off"],
    [`${pc} confidence range`, `${fmt(s.ci[0])} to ${fmt(s.ci[1])}`, "for the average"],
    ["Lower quartile (Q1)", fmt(s.q1)],
    ["Upper quartile (Q3)", fmt(s.q3)],
    ["Middle half (IQR)", fmt(s.iqr), "Q3 minus Q1"],
    ["Unusual values", s.outliers.length ? s.outliers.slice(0, 6).map(fmt).join(", ") + (s.outliers.length > 6 ? "…" : "") : "None", `outside ${fmt(s.fences[0])} to ${fmt(s.fences[1])}`],
    ["Skewness", fmt(s.skew), Math.abs(s.skew) < 0.5 ? "fairly even on both sides" : s.skew > 0 ? "stretched out to the high side" : "stretched out to the low side"],
  ];
  const twoRows = (): [string, string, string?][] =>
    !sa || !sb || !cmp
      ? []
      : [
          [`${names[0]}: average`, fmt(sa.mean), `${sa.n} numbers, spread ${fmt(sa.sd)}`],
          [`${names[1]}: average`, fmt(sb.mean), `${sb.n} numbers, spread ${fmt(sb.sd)}`],
          ["Difference", fmt(cmp.diff), cmp.paired ? `average of ${names[1]} minus ${names[0]}, pair by pair` : `${names[1]} minus ${names[0]}`],
          [`${pc} confidence range`, `${fmt(cmp.ci[0])} to ${fmt(cmp.ci[1])}`, "for the difference"],
          ["t", fmt(cmp.t), cmp.paired ? "paired t test" : "Welch's t test"],
          ["Degrees of freedom", cmp.df.toLocaleString("en", { maximumFractionDigits: 1 })],
          ["p value", pText(cmp.p), "two-sided"],
          ["Effect size (Cohen's d)", fmt(cmp.d), `${effectWord(cmp.d)} difference`],
          [`${names[0]}: middle`, fmt(sa.median)],
          [`${names[1]}: middle`, fmt(sb.median)],
        ];
  const rows = two ? twoRows() : sa ? oneRows(sa) : [];
  const copyText = rows.map(([k, v]) => `${k}\t${v}`).join("\n");

  // In a sentence: "the first set", or the column name from a CSV.
  const said = (i: 0 | 1) => (names[i] === ["First set", "Second set"][i] ? ["the first set", "the second set"][i] : names[i]);
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  let summary = "";
  if (!two && sa) {
    summary = `Half of your numbers sit between ${fmt(sa.q1)} and ${fmt(sa.q3)}. With ${pc} confidence, the true average is between ${fmt(sa.ci[0])} and ${fmt(sa.ci[1])}. ${
      sa.outliers.length ? `${sa.outliers.length} ${sa.outliers.length === 1 ? "value looks" : "values look"} unusual: ${sa.outliers.slice(0, 4).map(fmt).join(", ")}${sa.outliers.length > 4 ? "…" : ""}.` : "Nothing looks unusual."
    }`;
  } else if (cmp && sa && sb) {
    const dir = cmp.diff === 0 ? "the same as" : `${fmt(Math.abs(cmp.diff))} ${cmp.diff > 0 ? "higher" : "lower"} than`;
    const real = cmp.p < 1 - confidence;
    summary = `${cap(said(1))} averages ${dir} ${said(0)}${cmp.paired ? ", pair by pair" : ""}. With ${pc} confidence, the real difference is between ${fmt(cmp.ci[0])} and ${fmt(cmp.ci[1])}. ${
      real
        ? `That's unlikely to be chance (p ${cmp.p < 0.001 ? "below 0.001" : `= ${pText(cmp.p)}`}), and it's a ${effectWord(cmp.d)} difference.`
        : `That could be chance (p = ${pText(cmp.p)}): the range includes no difference at all.`
    }`;
  }
  const pairProblem = two && paired === "paired" && sa && sb && pa.nums.length !== pb.nums.length;

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="What do you have?"
        value={mode}
        className="motion-enter sm:w-96"
        options={[
          { value: "one", label: "One set of numbers" },
          { value: "two", label: "Compare two sets" },
        ]}
        onChange={setMode}
      />
      <div className="flex flex-wrap items-start gap-4">
        <section aria-label="Your numbers" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <FileUp aria-hidden="true" />
              Open a CSV
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!a && !b}
              onClick={() => {
                setA("");
                setB("");
                setCols([]);
                setNames(["First set", "Second set"]);
              }}
            >
              Clear
            </Button>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ""))} />
          </div>
          {fileNote && <Note tone="warn">{fileNote}</Note>}
          {cols.length > 0 && (
            <div className="flex flex-col gap-3">
              <Field label={two ? "Column for the first set" : "Column"}>
                <ColumnChips label={two ? "Column for the first set" : "Column"} cols={cols} value={picked[0]} onPick={(v) => pick(0, v)} />
              </Field>
              {two && (
                <Field label="Column for the second set">
                  <ColumnChips label="Column for the second set" cols={cols} value={picked[1]} onPick={(v) => pick(1, v)} />
                </Field>
              )}
            </div>
          )}
          <div className={two ? "grid gap-4 md:grid-cols-2" : ""}>
            <Field id="st-a" label={two ? names[0] : "Your numbers"} hint={readHint(pa)}>
              <Textarea id="st-a" value={a} onChange={(e) => setA(e.target.value)} spellCheck={false} className="min-h-36 font-sans text-[15px]" />
            </Field>
            {two && (
              <Field id="st-b" label={names[1]} hint={readHint(pb)}>
                <Textarea id="st-b" value={b} onChange={(e) => setB(e.target.value)} spellCheck={false} className="min-h-36 font-sans text-[15px]" />
              </Field>
            )}
          </div>
          {!two && a === SAMPLE && <p className="-mt-3 text-xs text-muted-foreground">Sample numbers: minutes 24 people took to finish a task.</p>}
          <div className="flex flex-wrap items-start gap-5">
            {two ? (
              <Field label="The two sets are" hint={paired === "paired" ? "The same people measured twice, like before and after. Numbers are paired in order." : "Different people or things in each set."}>
                <Segmented
                  label="The two sets are"
                  value={paired}
                  className="sm:w-80"
                  options={[
                    { value: "apart", label: "Different people" },
                    { value: "paired", label: "Same people, twice" },
                  ]}
                  onChange={setPaired}
                />
              </Field>
            ) : (
              <Field label="These numbers are" hint={pop === "pop" ? "Every member of the group, so the spread divides by n." : "A sample of a bigger group, so the spread divides by n − 1."}>
                <Segmented
                  label="These numbers are"
                  value={pop}
                  className="sm:w-60"
                  options={[
                    { value: "sample", label: "A sample" },
                    { value: "pop", label: "Everyone" },
                  ]}
                  onChange={setPop}
                />
              </Field>
            )}
            <Field label="Confidence">
              <Segmented label="Confidence" value={conf} options={CONF} onChange={setConf} className="sm:w-52" />
            </Field>
            <Field label="Decimals">
              <Segmented label="Decimals" value={dec} options={DEC} onChange={setDec} className="sm:w-44" />
            </Field>
          </div>
          {pairProblem && (
            <Note tone="warn">
              Paired sets need the same count: {names[0]} has {pa.nums.length} and {names[1]} has {pb.nums.length}.
            </Note>
          )}
          {(two ? sa && sb : sa) && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Chart</h3>
                {!two && (
                  <Segmented
                    label="Chart"
                    value={chart}
                    className="w-auto"
                    options={[
                      { value: "hist", label: "Histogram" },
                      { value: "box", label: "Box plot" },
                    ]}
                    onChange={setChart}
                  />
                )}
              </div>
              {two && sa && sb ? (
                <BoxPlots
                  sets={[
                    { name: names[0], s: sa },
                    { name: names[1], s: sb },
                  ]}
                  fmt={fmt}
                />
              ) : sa && chart === "hist" ? (
                <Histogram s={sa} fmt={fmt} />
              ) : (
                sa && <BoxPlots sets={[{ name: "Your numbers", s: sa }]} fmt={fmt} />
              )}
              <p className="text-xs text-muted-foreground">Orange marks unusual values: more than 1.5 × the middle half beyond it.</p>
            </div>
          )}
          {rows.length > 0 && (
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold">All results</h3>
              <Results rows={rows} />
              <p className="pt-2 text-xs text-muted-foreground">Quartiles use the inclusive method, the same as Excel&rsquo;s QUARTILE.INC and Google Sheets&rsquo; QUARTILE.</p>
            </div>
          )}
        </section>

        <aside aria-label="Result" aria-live="polite" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          {!two && sa ? (
            <Figs
              items={[
                ["Average", fmt(sa.mean), "mean"],
                ["Middle", fmt(sa.median), "median"],
                ["Spread", fmt(sa.sd), "standard deviation"],
                ["Count", sa.n.toLocaleString("en"), "numbers"],
              ]}
            />
          ) : cmp && sa && sb ? (
            <Figs
              items={[
                [names[0], fmt(sa.mean), "average"],
                [names[1], fmt(sb.mean), "average"],
                ["Difference", fmt(cmp.diff), "second minus first"],
                ["p value", pText(cmp.p), cmp.paired ? "paired t test" : "Welch's t test"],
              ]}
            />
          ) : null}
          {summary ? (
            <p className="rounded-xl bg-muted p-3 text-sm leading-relaxed">{summary}</p>
          ) : (
            <p className="text-sm text-muted-foreground">{two ? (pairProblem ? "Give both sets the same count to pair them." : "Add at least 2 numbers to each set to compare them.") : "Add at least 2 numbers to see the results."}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <CopyMain text={copyText} label="Copy results" />
            <Button
              variant="outline"
              size="lg"
              disabled={!rows.length}
              onClick={() => downloadBlob(new Blob([writeCsv({ headers: ["Measure", "Value", "Note"], rows: rows.map(([k, v, h]) => [k, v, h ?? ""]) })], { type: "text/csv" }), "statistics.csv")}
            >
              <Download aria-hidden="true" />
              CSV
            </Button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">Copied results paste into a spreadsheet as two columns.</p>
        </aside>
      </div>
    </div>
  );
}
