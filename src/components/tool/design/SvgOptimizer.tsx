"use client";

import { Check, Download, Info, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Field, Note } from "@/components/tool/creator/parts";
import { Dropzone } from "@/components/tool/Dropzone";
import { Counter } from "@/components/tool/text/Counter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { svgUrl } from "@/lib/design/patterns";
import { forSite, SVG_START, type SvgOptions } from "@/lib/design/svg-config";
import { optimizeSvg, SAME, svgDifference, svgToReact } from "@/lib/design/svg-run";
import { SVG_SAMPLES } from "@/lib/design/svg-samples";
import { makeZip } from "@/lib/file/zip";
import { normalizeSvg } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { Block, CodeOut, Main, Settings, SwitchRow } from "./parts";
import { useFiles } from "./use-files";

const MAX_FILES = 100;
const MAX_BYTES = 5 * 1024 * 1024;

interface Source {
  id: number;
  name: string;
  text: string;
}
interface Result {
  svg: string;
  /** SVGO couldn't read it, so it's unchanged. */
  failed: boolean;
  /** Share of the picture that looks different, or null if it couldn't be drawn. */
  off: number | null;
}

const bytes = (t: string) => new Blob([t]).size;
/** For an <img>: an SVG in there can't run scripts or load anything. It needs a size of its own to show. */
function address(svg: string): string {
  try {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalizeSvg(svg).svg)}`;
  } catch {
    return "";
  }
}
let nextId = 1;
const sources = (list: { name: string; text: string }[]): Source[] => list.map((f) => ({ ...f, id: nextId++ }));

function Thumb({ svg, alt, className }: { svg: string; alt: string; className?: string }) {
  // Reading an SVG needs the browser, so there is no picture in the page's own HTML.
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => setSrc(address(svg)), [svg]);
  if (src === null) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={alt} className={cn("max-h-full max-w-full object-contain", className)} /> : <span className="text-xs text-muted-foreground">No picture</span>;
}

export function SvgOptimizer() {
  const [files, setFiles] = useState<Source[]>(() => sources(SVG_SAMPLES));
  const [example, setExample] = useState(true);
  const [options, setOptions] = useState<SvgOptions>(SVG_START);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [working, setWorking] = useState(true);
  const [on, setOn] = useState(0);
  const [back, setBack] = useState<"light" | "dark" | "squares">("light");
  const [format, setFormat] = useState<"svg" | "react" | "css">("svg");
  const [pasted, setPasted] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [broken, setBroken] = useState(false);
  const run = useRef(0);
  const exampleRef = useRef(true);
  exampleRef.current = example;
  const set = (p: Partial<SvgOptions>) => setOptions((o) => ({ ...o, ...p }));

  useEffect(() => {
    const me = ++run.current;
    const still = () => me === run.current;
    if (!files.length) return;
    setWorking(true);
    // Wait a moment, so typing or stepping a number doesn't start over each time.
    const t = setTimeout(async () => {
      for (const f of files) {
        let svg: string | null;
        try {
          svg = await optimizeSvg(f.text, options, still);
        } catch {
          if (still()) {
            setBroken(true);
            setWorking(false);
          }
          return;
        }
        if (!still()) return;
        // SVGO can make a tiny file a little bigger. Then the original is the better one.
        const use = svg !== null && (forSite(options) || bytes(svg) < bytes(f.text)) ? svg : f.text;
        const off = use === f.text ? 0 : await svgDifference(f.text, use);
        if (!still()) return;
        setResults((r) => ({ ...r, [f.id]: { svg: use, failed: svg === null, off } }));
      }
      setWorking(false);
    }, 150);
    return () => clearTimeout(t);
  }, [files, options]);

  const add = useCallback(async (list: File[]) => {
    const bad: string[] = [];
    const good: { name: string; text: string }[] = [];
    for (const f of list.slice(0, MAX_FILES)) {
      if (f.size > MAX_BYTES) bad.push(`${f.name} is ${formatBytes(f.size)}. The limit is 5 MB.`);
      else {
        const text = await f.text();
        if (/<svg[\s>]/i.test(text)) good.push({ name: f.name, text });
        else bad.push(`${f.name} isn't an SVG file.`);
      }
    }
    if (list.length > MAX_FILES) bad.push(`Only the first ${MAX_FILES} files were added.`);
    setErrors(bad);
    if (!good.length) return;
    setFiles((old) => {
      const room = [...(exampleRef.current ? [] : old), ...sources(good)];
      return room.slice(0, MAX_FILES);
    });
    setOn(0);
    setExample(false);
  }, []);
  const { open, input } = useFiles({ accept: ".svg,image/svg+xml", multiple: true, on: files.length > 0, onFiles: add });
  useHandoff(add);

  const pastedError = pasted.trim() && !/<svg[\s>]/i.test(pasted) ? "This doesn't look like SVG code. It should start with <svg." : "";

  if (!files.length) {
    return (
      <div className="flex flex-col gap-5">
        {errors.map((e) => (
          <Note key={e} tone="warn">
            {e}
          </Note>
        ))}
        <Dropzone accept={["image/svg+xml"]} onFiles={add} title="Drop your SVG files here" noun={["an SVG", "SVG files"]} hint={`Up to ${MAX_FILES} files, 5 MB each, or paste the code below`} />
        <section aria-label="Paste code" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <Field id="svg-code" label="SVG code" hint={pastedError || undefined}>
            <Textarea id="svg-code" rows={5} spellCheck={false} placeholder="<svg …" value={pasted} onChange={(e) => setPasted(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={!pasted.trim() || !!pastedError}
              onClick={() => {
                setFiles(sources([{ name: "pasted.svg", text: pasted }]));
                setExample(false);
                setPasted("");
                setErrors([]);
                setOn(0);
              }}
            >
              Use this code
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setFiles(sources(SVG_SAMPLES));
                setExample(true);
                setErrors([]);
                setOn(0);
              }}
            >
              Try a sample
            </Button>
          </div>
        </section>
      </div>
    );
  }

  const current = files[Math.min(on, files.length - 1)];
  const result = results[current.id];
  const out = result?.svg ?? current.text;
  const done = files.filter((f) => results[f.id]);
  const before = done.reduce((n, f) => n + bytes(f.text), 0);
  const after = done.reduce((n, f) => n + bytes(results[f.id].svg), 0);
  const saved = before ? Math.round((1 - after / before) * 100) : 0;
  const code = format === "svg" ? out : format === "react" ? svgToReact(out, current.name) || out : `.icon {\n  background: ${svgUrl(out)} center / contain no-repeat;\n}`;

  const save = async () => {
    const all = files.map((f) => ({ name: /\.svg$/i.test(f.name) ? f.name : `${f.name}.svg`, data: new Blob([results[f.id]?.svg ?? f.text], { type: "image/svg+xml" }) }));
    if (all.length === 1) downloadBlob(all[0].data, all[0].name);
    else downloadBlob(await makeZip(all), "optimized-svgs.zip");
  };

  const box = cn("relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl border border-border", back === "light" ? "bg-white" : back === "dark" ? "bg-[#14171c]" : "bg-checker");

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Files">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div role="status" className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-4xl font-semibold tabular-nums tracking-tight">{saved < 0 ? `+${-saved}` : saved}%</span>
            <span className="text-sm text-muted-foreground">
              {saved < 0 ? "bigger" : "smaller"}: {formatBytes(before)} is now {formatBytes(after)}
              {working && done.length < files.length ? `, ${done.length} of ${files.length} done` : ""}
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={open}>
              <Plus /> Add files
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setFiles([]);
                setResults({});
                setErrors([]);
                setExample(false);
              }}
            >
              Clear
            </Button>
          </div>
        </div>
        {errors.map((e) => (
          <Note key={e} tone="warn">
            {e}
          </Note>
        ))}
        {broken && <Note tone="warn">The optimizer couldn&apos;t start in this browser. Reload the page, or try another browser.</Note>}
        <ul aria-label="SVG files" className="flex max-h-[340px] flex-col gap-1.5 overflow-auto">
          {files.map((f, i) => {
            const r = results[f.id];
            const a = bytes(f.text);
            const b = r ? bytes(r.svg) : a;
            const odd = r && !options.text && r.off !== null && r.off >= SAME;
            return (
              <li key={f.id}>
                <button type="button" aria-pressed={f.id === current.id} onClick={() => setOn(i)} className="flex w-full items-center gap-3 rounded-xl border border-border p-2 pr-3.5 text-left text-sm transition hover:border-input aria-pressed:border-foreground">
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1.5">
                    <Thumb svg={f.text} alt="" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{f.name}</span>
                    <span className="block text-[13px] tabular-nums text-muted-foreground">
                      {formatBytes(a)}
                      {r ? ` → ${formatBytes(b)}` : ""}
                    </span>
                  </span>
                  {odd && <TriangleAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Looks different" />}
                  <span className={cn("shrink-0 font-semibold tabular-nums", r && b < a && "text-success")}>{!r ? "…" : r.failed ? "Can't read it" : b < a ? `−${Math.round((1 - b / a) * 100)}%` : b > a ? `+${Math.round((b / a - 1) * 100)}%` : "Same"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ["Before", current.text],
              ["After", out],
            ] as const
          ).map(([name, svg]) => (
            <figure key={name} className="flex min-w-0 flex-col gap-1.5">
              {/* An SVG in an <img> can't see the page's text colour, so "text colour" shows as black. */}
              <div className={box}>
                <Thumb svg={svg} alt={`${name}: ${current.name}`} className="absolute inset-0 size-full p-4" />
              </div>
              <figcaption className="text-center text-[13px] text-muted-foreground">{name}</figcaption>
            </figure>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Verdict result={result} text={options.text} />
          <Segmented
            label="Background"
            className="w-auto min-w-52"
            value={back}
            onChange={setBack}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "squares", label: "Squares" },
            ]}
          />
        </div>
        <CodeOut
          title="Code"
          code={code}
          label="Copy the code"
          aside={
            <Segmented
              label="Code for"
              className="w-auto min-w-52"
              value={format}
              onChange={setFormat}
              options={[
                { value: "svg", label: "SVG" },
                { value: "react", label: "React" },
                { value: "css", label: "CSS" },
              ]}
            />
          }
        />
      </Main>

      <Settings label="Optimizer settings">
        <Section title="Make smaller">
          <SwitchRow id="svg-left" label="Remove editor leftovers" hint="Comments, names and notes from Illustrator, Figma or Inkscape" checked={options.leftovers} onChange={(leftovers) => set({ leftovers })} />
          <SwitchRow id="svg-hidden" label="Remove hidden shapes" checked={options.hidden} onChange={(hidden) => set({ hidden })} />
          <SwitchRow id="svg-ids" label="Remove unused ids" hint="Turn off if your CSS uses them" checked={options.ids} onChange={(ids) => set({ ids })} />
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="svg-dp" className="text-sm font-medium">
              Decimals
            </label>
            <Counter id="svg-dp" label="Decimals to keep" value={options.decimals} min={0} max={5} onChange={(decimals) => set({ decimals })} />
          </div>
        </Section>
        <Section title="For use on a site">
          <SwitchRow id="svg-fill" label="Let it fill its box" hint="Takes out the fixed width and height" checked={options.fill} onChange={(fill) => set({ fill })} />
          <SwitchRow id="svg-text" label="Use the text colour" hint="For icons with one colour" checked={options.text} onChange={(text) => set({ text })} />
        </Section>
        <Block>
          <Button size="lg" onClick={save} disabled={working || broken}>
            <Download /> {working && !broken ? "Working…" : files.length > 1 ? `Download all ${files.length} as a ZIP` : "Download SVG"}
          </Button>
        </Block>
      </Settings>
    </div>
  );
}

function Verdict({ result, text }: { result?: Result; text: boolean }) {
  if (!result) return <p className="text-sm text-muted-foreground">Checking…</p>;
  const ok = !result.failed && result.off !== null && result.off < SAME;
  const [Icon, words] = result.failed
    ? [TriangleAlert, "This file couldn't be read, so it was left as it is."]
    : result.off === null
      ? [Info, "This browser couldn't draw the file to compare it. Look at both pictures before you use it."]
      : ok
        ? [Check, "Looks the same as before."]
        : text
          ? [Info, "The colour now follows your text. Here it shows as black."]
          : [TriangleAlert, `${result.off.toFixed(1)}% of the picture looks different. Keep more decimals.`];
  return (
    <p role="status" className="flex min-w-0 flex-1 items-start gap-2 text-sm">
      <Icon className={cn("mt-0.5 size-4 shrink-0", ok ? "text-success" : Icon === TriangleAlert ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")} aria-hidden="true" />
      {words}
    </p>
  );
}
