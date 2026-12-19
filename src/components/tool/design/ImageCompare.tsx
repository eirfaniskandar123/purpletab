"use client";

import { ArrowLeftRight, Check, CloudUpload, Download, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CompareView } from "@/components/tool/CompareView";
import { Note } from "@/components/tool/creator/parts";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { shopPage, siteFontReady } from "@/lib/design/samples";
import { type Area, findChanges, matchSizes, paintChanges, pixelGaps, whereIs } from "@/lib/image/compare";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { STILL_IMAGES } from "@/tools/registry";
import { Block, Main, Range, Settings, SwitchRow } from "./parts";
import { useFiles } from "./use-files";

const MAX_BYTES = 50 * 1024 * 1024;
/** Long screenshots stay readable, and the two pictures still fit in memory on a phone. */
const MAX_SIDE = 16000;
const MAX_AREA = 16_000_000;
const ACCEPT = [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(",");
const PINK = "#c2185b";

interface Picture {
  name: string;
  canvas: HTMLCanvasElement;
}
type Pair = [Picture | null, Picture | null];
type View = "changes" | "slide" | "side" | "fade";
const NAMES = ["First", "Second"] as const;

function make(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!];
}

/** Both pictures on canvases of the same size. */
function lineUp(a: HTMLCanvasElement, b: HTMLCanvasElement) {
  const m = matchSizes(a, b);
  const put = (src: HTMLCanvasElement, h: number) => {
    if (src.width === m.w && src.height === m.h) return src;
    const [c, x] = make(m.w, m.h);
    x.imageSmoothingQuality = "high";
    x.drawImage(src, 0, 0, m.w, h);
    return c;
  };
  return { ...m, a: put(a, a.height), b: put(b, m.second) };
}

function Pixels({ src, label, className, style }: { src: HTMLCanvasElement; label: string; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = src.width;
    c.height = src.height;
    c.getContext("2d")!.drawImage(src, 0, 0);
  }, [src]);
  return <canvas ref={ref} role="img" aria-label={label} className={cn("block", className)} style={style} />;
}

function Slot({ which, picture, onChange }: { which: 0 | 1; picture: Picture; onChange: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const k = Math.min(96 / picture.canvas.width, 96 / picture.canvas.height);
    c.width = Math.max(1, Math.round(picture.canvas.width * k));
    c.height = Math.max(1, Math.round(picture.canvas.height * k));
    c.getContext("2d")!.drawImage(picture.canvas, 0, 0, c.width, c.height);
  }, [picture]);
  return (
    <div data-slot={which} className="flex min-w-0 items-center gap-3 rounded-xl border border-border p-2.5">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
        <canvas ref={ref} aria-hidden="true" className="max-h-full max-w-full" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-semibold" title={picture.name}>
          {picture.name}
        </span>
        <span className="block text-[13px] tabular-nums text-muted-foreground">
          {NAMES[which]} · {picture.canvas.width} × {picture.canvas.height}
        </span>
      </span>
      <Button variant="outline" size="icon" aria-label={`Change the ${NAMES[which].toLowerCase()} picture`} title="Change" onClick={onChange}>
        <RefreshCw />
      </Button>
    </div>
  );
}

function EmptySlot({ which, picture, main, onPick }: { which: 0 | 1; picture: Picture | null; main: boolean; onPick: () => void }) {
  return (
    <div data-slot={which} className="dropzone flex min-h-60 flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-border bg-surface p-6 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">{picture ? <Check className="size-6" aria-hidden="true" /> : <CloudUpload className="size-6" aria-hidden="true" />}</span>
      <p className="max-w-full truncate text-lg font-semibold">{picture ? picture.name : `${NAMES[which]} picture`}</p>
      <p className="text-sm text-muted-foreground">{picture ? `${picture.canvas.width} × ${picture.canvas.height}` : "Drop it here, or paste with Ctrl + V"}</p>
      <Button variant={main ? "default" : "outline"} className="mt-1.5" onClick={onPick}>
        {picture ? "Change" : `Choose the ${NAMES[which].toLowerCase()} picture`}
      </Button>
    </div>
  );
}

export function ImageCompare() {
  const [pair, setPair] = useState<Pair>([null, null]);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("changes");
  const [zoom, setZoom] = useState<"fit" | "100" | "200">("fit");
  const [fade, setFade] = useState(50);
  const [ignore, setIgnore] = useState(12);
  const [boxes, setBoxes] = useState(true);
  const [hot, setHot] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const target = useRef<0 | 1>(0);
  const split = useRef(50);
  const marks = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const add = useCallback(async (files: File[], at: 0 | 1 | null) => {
    started.current = true;
    setReady(true);
    setError("");
    const read = async (f: File): Promise<Picture | null> => {
      if (f.size > MAX_BYTES) {
        setError(`${f.name} is too big. The limit is 50 MB.`);
        return null;
      }
      try {
        const v = await checkImage(f, STILL_IMAGES);
        if (!v.ok) {
          setError(refusedText(v, STILL_IMAGES));
          return null;
        }
        return { name: f.name, canvas: await fileToCanvas(v.file, MAX_SIDE, MAX_AREA) };
      } catch {
        setError(`${f.name} couldn't be opened as a picture.`);
        return null;
      }
    };
    const [one, two] = await Promise.all(files.slice(0, 2).map(read));
    setHot(null);
    setPair((p) => {
      const next: Pair = [...p];
      if (files.length > 1) {
        next[0] = one ?? p[0];
        next[1] = two ?? p[1];
      } else if (one) next[at ?? (p[0] && !p[1] ? 1 : 0)] = one;
      return next;
    });
  }, []);

  const { open, input } = useFiles({
    accept: ACCEPT,
    multiple: true,
    onFiles: (files, on) => {
      const slot = on?.closest("[data-slot]")?.getAttribute("data-slot");
      add(files, slot ? (Number(slot) as 0 | 1) : on ? null : target.current);
      target.current = 0;
    },
  });
  const pick = (which: 0 | 1) => {
    target.current = which;
    open();
  };
  useHandoff(
    useCallback(
      (files: File[]) => {
        add(files, files.length === 1 ? 0 : null);
      },
      [add],
    ),
  );

  const sample = useCallback(() => {
    setHot(null);
    setError("");
    setPair([
      { name: "page-old.png", canvas: shopPage(false) },
      { name: "page-new.png", canvas: shopPage(true) },
    ]);
  }, []);
  useEffect(() => {
    let alive = true;
    siteFontReady().then(() => {
      if (!alive || started.current) return;
      started.current = true;
      sample();
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [sample]);

  const both = useMemo(() => (pair[0] && pair[1] ? lineUp(pair[0].canvas, pair[1].canvas) : null), [pair]);
  const compared = useMemo(() => {
    if (!both) return null;
    const read = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, both.w, both.h).data;
    const second = read(both.b);
    return { second, gaps: pixelGaps(read(both.a), second) };
  }, [both]);
  const changes = useMemo(() => (both && compared ? findChanges(compared.gaps, both.w, both.h, ignore) : null), [both, compared, ignore]);
  const marked = useMemo(() => {
    if (!both || !compared || view !== "changes") return null;
    const [c, x] = make(both.w, both.h);
    const d = x.createImageData(both.w, both.h);
    paintChanges(compared.second, compared.gaps, ignore, d.data);
    x.putImageData(d, 0, 0);
    return c;
  }, [both, compared, ignore, view]);

  if (!ready) return <div className="h-[560px] animate-pulse rounded-2xl border border-border bg-card" />;

  if (!pair[0] || !pair[1] || !both || !changes) {
    return (
      <div className="flex flex-col gap-4">
        {input}
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {([0, 1] as const).map((i) => (
            <EmptySlot key={i} which={i} picture={pair[i]} main={i === (pair[0] ? 1 : 0)} onPick={() => pick(i)} />
          ))}
        </div>
        <p className="text-center text-sm text-muted-foreground">
          No pictures at hand?{" "}
          <button type="button" onClick={sample} className="font-medium text-foreground underline underline-offset-4">
            Try a sample
          </button>
        </p>
      </div>
    );
  }

  const [a, b] = [pair[0], pair[1]];
  const wide = view === "side" ? both.w * 2 + 16 : both.w;
  const width = zoom === "fit" ? "100%" : `${(wide * Number(zoom)) / 100}px`;
  const shownBoxes = boxes ? changes.areas.slice(0, 40) : [];

  const show = (i: number) => {
    setView("changes");
    setBoxes(true);
    setHot(i);
    requestAnimationFrame(() => marks.current?.querySelector(`[data-box="${i}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  };

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const { w, h } = both;
      const [c, x] = make(view === "side" ? w * 2 + 16 : w, h);
      if (view === "changes") {
        x.drawImage(marked!, 0, 0);
        drawBoxes(x, shownBoxes, w);
      } else if (view === "side") {
        x.drawImage(both.a, 0, 0);
        x.drawImage(both.b, w + 16, 0);
      } else if (view === "fade") {
        x.globalAlpha = 1 - fade / 100;
        x.drawImage(both.a, 0, 0);
        x.globalCompositeOperation = "lighter";
        x.globalAlpha = fade / 100;
        x.drawImage(both.b, 0, 0);
      } else {
        const at = Math.round((split.current / 100) * w);
        if (at) x.drawImage(both.a, 0, 0, at, h, 0, 0, at, h);
        if (at < w) x.drawImage(both.b, at, 0, w - at, h, at, 0, w - at, h);
        const line = Math.max(2, Math.round(w / 480));
        x.fillStyle = "#ffffff";
        x.fillRect(at - line / 2, 0, line, h);
      }
      downloadBlob(await canvasToBlob(c, "image/png"), `${{ changes: "what-changed", slide: "compare", side: "side-by-side", fade: "fade" }[view]}.png`);
    } catch {
      setError("This picture is too big for your browser to save. Make both pictures smaller first.");
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Pictures">
        <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Slot which={0} picture={a} onChange={() => pick(0)} />
          <Button
            variant="outline"
            size="icon"
            aria-label="Swap the two pictures"
            title="Swap"
            className="justify-self-center max-sm:rotate-90"
            onClick={() => {
              setPair([b, a]);
              setHot(null);
            }}
          >
            <ArrowLeftRight />
          </Button>
          <Slot which={1} picture={b} onChange={() => pick(1)} />
        </div>
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented<View>
            label="Show"
            className="w-full sm:w-auto sm:min-w-[400px]"
            value={view}
            onChange={setView}
            options={[
              { value: "changes", label: "Changes" },
              { value: "slide", label: "Slide" },
              { value: "side", label: "Both" },
              { value: "fade", label: "Fade" },
            ]}
          />
          <Segmented
            label="Zoom"
            className="w-auto min-w-44"
            value={zoom}
            onChange={setZoom}
            options={[
              { value: "fit", label: "Fit" },
              { value: "100", label: "100%" },
              { value: "200", label: "200%" },
            ]}
          />
        </div>
        {view === "fade" && <Range label="Second picture" value={fade} min={0} max={100} unit="%" onChange={setFade} />}
        <div tabIndex={0} role="group" aria-label="Compared pictures" className="max-h-[78vh] overflow-auto rounded-xl border border-border bg-muted">
          <div style={{ width }}>
            {view === "changes" && marked && (
              <div ref={marks} className="relative">
                <Pixels src={marked} label="What changed" className="h-auto w-full" />
                {shownBoxes.map((r, i) => (
                  <span
                    key={i}
                    data-box={i}
                    aria-hidden="true"
                    className="absolute rounded-[3px] border-2"
                    style={{
                      borderColor: PINK,
                      boxShadow: hot === i ? `0 0 0 4px color-mix(in srgb, ${PINK} 35%, transparent)` : undefined,
                      left: `calc(${(r.x / both.w) * 100}% - 4px)`,
                      top: `calc(${(r.y / both.h) * 100}% - 4px)`,
                      width: `calc(${(r.w / both.w) * 100}% + 8px)`,
                      height: `calc(${(r.h / both.h) * 100}% + 8px)`,
                    }}
                  >
                    <span className={cn("absolute -left-0.5 grid h-5 min-w-5 place-items-center px-1 text-[11px] font-bold leading-none text-white", tagBelow(r, both.w) ? "top-full rounded-b-[3px]" : "bottom-full rounded-t-[3px]")} style={{ background: PINK }}>
                      {i + 1}
                    </span>
                  </span>
                ))}
              </div>
            )}
            {view === "slide" && (
              <CompareView
                width={both.w}
                height={both.h}
                maxHeight={1e6}
                className="rounded-none"
                names={[...NAMES]}
                label="Slide between the two pictures"
                onSplit={(v) => {
                  split.current = v;
                }}
                before={<Pixels src={both.a} label="First picture" className="size-full" />}
                after={<Pixels src={both.b} label="Second picture" className="size-full" />}
              />
            )}
            {view === "side" && (
              <div className="grid grid-cols-2 gap-4">
                {[both.a, both.b].map((c, i) => (
                  <Pixels key={i} src={c} label={`${NAMES[i]} picture`} className="h-auto w-full bg-checker" />
                ))}
              </div>
            )}
            {view === "fade" && (
              <div className="bg-checker">
                {/* Added together inside a group of their own, the two parts always make a solid picture. */}
                <div className="relative isolate">
                  <Pixels src={both.a} label="First picture" className="h-auto w-full" style={{ opacity: 1 - fade / 100 }} />
                  <Pixels src={both.b} label="Second picture" className="absolute inset-0 size-full mix-blend-plus-lighter" style={{ opacity: fade / 100 }} />
                </div>
              </div>
            )}
          </div>
        </div>
        {both.how !== "same" && (
          <Note>
            {both.how === "scaled"
              ? "The pictures are the same shape but different sizes, so the second one is shown at the size of the first."
              : "The pictures have different shapes. They're lined up at the top and made equally wide, so any extra part counts as changed."}
          </Note>
        )}
      </Main>

      <Settings label="Compare settings">
        <Block>
          <div aria-live="polite" className="flex flex-col gap-1">
            <h2 className="text-sm font-semibold">What changed</h2>
            {changes.areas.length ? (
              <>
                <p className="text-4xl font-semibold tabular-nums tracking-tight">{changes.areas.length}</p>
                <p className="text-sm text-muted-foreground">
                  {changes.areas.length === 1 ? "place is" : "places are"} different, {changes.percent < 0.1 ? "less than 0.1" : changes.percent.toFixed(1)}% of the picture
                </p>
              </>
            ) : (
              <p className="flex items-start gap-2 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                {changes.count ? "Only a few tiny specks are different." : ignore > 0 ? "No differences above the level you ignore." : "The pictures are the same."}
              </p>
            )}
          </div>
          {changes.areas.length > 0 && (
            <ol aria-label="Places that changed" className="flex flex-col gap-1">
              {changes.areas.slice(0, 6).map((r, i) => (
                <li key={i}>
                  <button type="button" onClick={() => show(i)} aria-pressed={hot === i} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-accent aria-pressed:bg-accent">
                    <span className="grid h-6 min-w-6 place-items-center rounded-md px-1 text-xs font-bold text-white" style={{ background: PINK }}>
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      {whereIs(r, both.w, both.h)}
                      <span className="block text-xs tabular-nums text-muted-foreground">
                        {r.w} × {r.h} px
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {changes.areas.length > 6 && <li className="px-2 text-[13px] text-muted-foreground">and {changes.areas.length - 6} more</li>}
            </ol>
          )}
        </Block>
        <Block>
          <Range label="Ignore small differences" value={ignore} min={0} max={50} unit="%" onChange={setIgnore} />
          <p className="-mt-2 text-[13px] leading-relaxed text-muted-foreground">Raise it when a saved JPG shows specks everywhere.</p>
          {view === "changes" && <SwitchRow id="ic-boxes" label="Draw a box around each" checked={boxes} onChange={setBoxes} />}
        </Block>
        <Block>
          <Button size="lg" onClick={save} disabled={busy}>
            <Download /> {busy ? "Saving…" : "Download this view"}
          </Button>
          <Button variant="outline" onClick={() => setPair([null, null])}>
            Start again
          </Button>
        </Block>
      </Settings>
    </div>
  );
}

/** The number sits outside its box, so it never hides a small change. Near the top there is only room below. */
const tagBelow = (r: Area, w: number) => r.y < w * 0.07;

/** The numbered boxes, for the downloaded picture. */
function drawBoxes(x: CanvasRenderingContext2D, areas: Area[], w: number) {
  const line = Math.max(2, Math.round(w / 480));
  const tag = line * 10;
  x.lineWidth = line;
  x.strokeStyle = PINK;
  x.font = `700 ${line * 6}px system-ui, sans-serif`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  areas.forEach((r, i) => {
    const left = r.x - line * 2;
    const top = r.y - line * 2;
    x.strokeRect(left, top, r.w + line * 4, r.h + line * 4);
    const wide = Math.max(tag, x.measureText(String(i + 1)).width + line * 4);
    x.fillStyle = PINK;
    const tagTop = tagBelow(r, w) ? top + r.h + line * 4.5 : top - line / 2 - tag;
    x.fillRect(left - line / 2, tagTop, wide, tag);
    x.fillStyle = "#ffffff";
    x.fillText(String(i + 1), left - line / 2 + wide / 2, tagTop + tag / 2);
  });
}
