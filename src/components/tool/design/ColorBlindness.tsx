"use client";

import { ArrowRight, Check, Download, Plus, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CompareView } from "@/components/tool/CompareView";
import { Note } from "@/components/tool/creator/parts";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Segmented } from "@/components/ui/segmented";
import { siteFontReady, statusChart } from "@/lib/design/samples";
import { colourName, mainColours, type Mixed, mixedUp, simulate, simulateHex, standOut, VISION, type VisionId, visionMatrix } from "@/lib/design/vision";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";
import { Block, Main, Range, Settings } from "./parts";
import { useFiles } from "./use-files";

/** Big enough to look sharp on the page, small enough to redraw while the slider moves. The download is full size. */
const PREVIEW_SIDE = 1400;
const MAX_BYTES = 50 * 1024 * 1024;
const MORE = ["#7c5cff", "#111827", "#0ea5b7", "#d946ef", "#f5c400", "#94a3b8"];
const MAX_COLOURS = 8;

interface Picture {
  name: string;
  canvas: HTMLCanvasElement;
  /** Missing for the example. */
  file?: File;
}

function simulated(src: HTMLCanvasElement, m: number[]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  simulate(d.data, m);
  x.putImageData(d, 0, 0);
  return c;
}

function Pixels({ src, label }: { src: HTMLCanvasElement; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = src.width;
    c.height = src.height;
    c.getContext("2d")!.drawImage(src, 0, 0);
  }, [src]);
  return <canvas ref={ref} role="img" aria-label={label} className="block size-full" />;
}

function Pair({ a, b }: { a: string; b: string }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 overflow-hidden rounded-md ring-1 ring-black/10 dark:ring-white/15">
      <span className="h-7 w-6" style={{ background: a }} />
      <span className="h-7 w-6" style={{ background: b }} />
    </span>
  );
}

export function ColorBlindness() {
  const [what, setWhat] = useState<"picture" | "colours">("picture");
  const [type, setType] = useState<VisionId>("deutan");
  const [strength, setStrength] = useState(100);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [colours, setColours] = useState(["#2e9e4f", "#d9452f", "#c98a14", "#3f6fd8"]);
  const [said, setSaid] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = useRef(0);

  const kind = VISION.find((v) => v.id === type)!;
  const m = useMemo(() => visionMatrix(type, strength / 100), [type, strength]);

  const take = async ([f]: File[]) => {
    if (!f) return;
    const me = ++run.current;
    setError("");
    if (f.size > MAX_BYTES) return setError(`${f.name} is too big. The limit is 50 MB.`);
    try {
      const v = await checkImage(f, STILL_IMAGES);
      if (!v.ok) return setError(refusedText(v, STILL_IMAGES));
      const canvas = await fileToCanvas(v.file, PREVIEW_SIDE);
      if (me !== run.current) return;
      setPicture({ name: f.name, canvas, file: v.file });
      setWhat("picture");
    } catch {
      if (me === run.current) setError(`${f.name} couldn't be opened as a picture.`);
    }
  };
  const { open, input } = useFiles({ accept: [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(","), onFiles: take });
  useHandoff(take);

  useEffect(() => {
    let alive = true;
    siteFontReady().then(() => {
      if (alive) setPicture((p) => p ?? { name: "The example chart", canvas: statusChart() });
    });
    return () => {
      alive = false;
    };
  }, []);

  const seen = useMemo(() => (picture ? simulated(picture.canvas, m) : null), [picture, m]);
  const main = useMemo(() => {
    if (!picture) return [];
    const k = Math.min(1, 160 / picture.canvas.width);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(picture.canvas.width * k));
    c.height = Math.max(1, Math.round(picture.canvas.height * k));
    const x = c.getContext("2d", { willReadFrequently: true })!;
    // Without smoothing, so edges don't add colours that aren't in the picture.
    x.imageSmoothingEnabled = false;
    x.drawImage(picture.canvas, 0, 0, c.width, c.height);
    return mainColours(x.getImageData(0, 0, c.width, c.height).data);
  }, [picture]);
  const isPicture = what === "picture";
  const mixed = useMemo(() => mixedUp(isPicture ? main : colours, m), [isPicture, main, colours, m]);

  const fix = (p: Mixed) => {
    const r = standOut(colours, p.j, m);
    if (!r) return setSaid("No lighter or darker version works here. Try another colour.");
    setColours(colours.map((c, i) => (i === p.j ? r.hex : c)));
    setSaid(`${colourName(p.b)} is now ${r.darker ? "darker" : "lighter"}, so it stands out from ${colourName(p.a).toLowerCase()}.`);
  };

  const save = async () => {
    if (!picture) return;
    setBusy(true);
    setError("");
    try {
      const full = picture.file ? await fileToCanvas(picture.file) : picture.canvas;
      const blob = await canvasToBlob(simulated(full, m), "image/png");
      const base = picture.file ? picture.name.replace(/\.[^.]+$/, "") : "chart";
      downloadBlob(blob, `${base}-${kind.name.toLowerCase().replace(/ /g, "-")}.png`);
    } catch {
      setError("This picture is too big for your browser to save. Make it smaller first.");
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Check">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="What to check"
            className="w-auto min-w-64"
            value={what}
            onChange={setWhat}
            options={[
              { value: "picture", label: "A picture" },
              { value: "colours", label: "Your colours" },
            ]}
          />
          {isPicture && (
            <Button variant="outline" onClick={open}>
              <Upload /> Choose a picture
            </Button>
          )}
        </div>
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}

        {isPicture ? (
          <div className="flex flex-col gap-2">
            <div className="flex justify-between gap-3 text-[13px] font-medium text-muted-foreground">
              <span>Normal</span>
              <span>{kind.name}</span>
            </div>
            {picture && seen ? (
              <CompareView
                width={picture.canvas.width}
                height={picture.canvas.height}
                maxHeight={620}
                names={["Normal", kind.name]}
                tags={false}
                label={`${picture.name}, normal and as seen with ${kind.name.toLowerCase()} eyes`}
                before={<Pixels src={picture.canvas} label={picture.name} />}
                after={<Pixels src={seen} label={`As seen: ${kind.name}`} />}
              />
            ) : (
              <div className="aspect-[8/5] w-full animate-pulse rounded-lg bg-muted" />
            )}
            <p className="text-[13px] text-muted-foreground">Drag across the picture to compare. You can also drop a picture anywhere on this page, or paste one.</p>
          </div>
        ) : (
          <>
            <ul aria-label="Your colours with each kind of colour blindness" className="flex flex-col gap-1.5">
              {[{ id: null, name: "Normal" }, ...VISION].map((v) => (
                <li key={v.name} className={cn("grid items-center gap-1.5 rounded-lg p-1.5 text-[13px]", v.id === type && "bg-surface font-semibold")} style={{ gridTemplateColumns: `84px repeat(${colours.length}, minmax(0, 1fr))` }}>
                  <span>{v.name}</span>
                  {colours.map((c, i) => (
                    <span key={i} className="h-10 rounded-md ring-1 ring-inset ring-black/10 dark:ring-white/15 sm:h-12" style={{ background: v.id ? simulateHex(c, visionMatrix(v.id, strength / 100)) : c }} />
                  ))}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {colours.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-0.5">
                  <ColourField label={`Colour ${i + 1}`} value={c} onChange={(hex) => setColours(colours.map((x, n) => (n === i ? hex : x)))} />
                  <button
                    type="button"
                    aria-label={`Remove colour ${i + 1}`}
                    disabled={colours.length <= 2}
                    onClick={() => setColours(colours.filter((_, n) => n !== i))}
                    className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </span>
              ))}
              {colours.length < MAX_COLOURS && (
                <Button variant="outline" onClick={() => setColours([...colours, MORE.find((c) => !colours.includes(c)) ?? "#888888"])}>
                  <Plus /> Add
                </Button>
              )}
            </div>
          </>
        )}

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Colours that get mixed up</h2>
          {mixed.length ? (
            <ul aria-label="Colours that get mixed up" className="flex flex-col gap-2">
              {mixed.slice(0, 6).map((p) => (
                <li key={`${p.i}-${p.j}`} className="flex flex-wrap items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-sm">
                  <Pair a={p.a} b={p.b} />
                  <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <Pair a={simulateHex(p.a, m)} b={simulateHex(p.b, m)} />
                  <span className="min-w-36 flex-1 font-medium">
                    {colourName(p.a)} and {colourName(p.b).toLowerCase()}
                    <span className="block text-[13px] font-normal text-muted-foreground">{p.left < 5 ? "Look almost the same" : "Easy to mix up"}</span>
                  </span>
                  {!isPicture && (
                    <Button variant="outline" size="sm" onClick={() => fix(p)} aria-label={`Fix ${colourName(p.a).toLowerCase()} and ${colourName(p.b).toLowerCase()}`}>
                      Fix
                    </Button>
                  )}
                </li>
              ))}
              {mixed.length > 6 && <li className="text-[13px] text-muted-foreground">and {mixed.length - 6} more</li>}
            </ul>
          ) : (
            (picture || !isPicture) && (
              <p className="flex items-center gap-2 text-sm">
                <Check className="size-4 text-success" aria-hidden="true" /> {isPicture ? "The main colours stay easy to tell apart." : "All of these colours stay easy to tell apart."}
              </p>
            )
          )}
          <p role="status" className="text-sm text-muted-foreground empty:hidden">
            {isPicture ? "" : said}
          </p>
        </div>
      </Main>

      <Settings label="Check settings">
        <Section title="Show it as">
          <div role="group" aria-label="Kind of colour blindness" className="flex flex-col gap-2">
            {VISION.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === type}
                onClick={() => setType(v.id)}
                className="rounded-xl border border-border px-3.5 py-2.5 text-left transition hover:border-input aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
              >
                <span className="block text-sm font-semibold">{v.name}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{v.line}</span>
              </button>
            ))}
          </div>
        </Section>
        <Block>
          <Range label="How strong" value={strength} min={20} max={100} step={5} unit="%" onChange={setStrength} />
          <p className="text-[13px] leading-relaxed text-muted-foreground">About 1 in 12 men and 1 in 200 women can&apos;t tell some colours apart. Most of them mix up red and green.</p>
        </Block>
        {isPicture && (
          <Block>
            <Button size="lg" onClick={save} disabled={!picture || busy}>
              <Download /> {busy ? "Saving…" : "Download the picture"}
            </Button>
          </Block>
        )}
      </Settings>
    </div>
  );
}
