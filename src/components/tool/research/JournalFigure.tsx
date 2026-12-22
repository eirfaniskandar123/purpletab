"use client";

/**
 * Journal figure: one or more pictures at the width and sharpness a journal asks for. It shows the figure at its place
 * on the page, lists what would be sent back, and saves TIFF, PNG, JPG or PDF with the sharpness written in the file.
 */
import { ArrowUp, Check, Download, LoaderCircle, Plus, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Main, Settings } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { Dropzone } from "@/components/tool/Dropzone";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Counter } from "@/components/tool/text/Counter";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { simulate, visionMatrix } from "@/lib/design/vision";
import { downloadBlob } from "@/lib/image/process";
import { check, type Contents, EXT, type FileType, type JournalId, JOURNALS, layout, letterPoints, type LetterStyle, type Mark, MAX_PICTURES, pin, type Pinned, pixelsAt, RULES_READ, TYPE_NAMES, unpin } from "@/lib/research/figure";
import { closePicture, type FigureLook, fromPixels, openPicture, paintFigure, type Picture, saveFigure } from "@/lib/research/figure-draw";
import { SAMPLE_MARK, samplePictures } from "@/lib/research/figure-sample";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";

const ACCEPT = [...STILL_IMAGES, "application/pdf"];
const MAX_BYTES = 50 * 1024 * 1024;
type See = "page" | "close" | "cvd" | "grey";
const PAGE_W = 210;
const MARGIN = 10;
const COLUMN = 90;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function JournalFigure() {
  const [pics, setPics] = useState<Picture[]>([]);
  const [mark, setMark] = useState<Pinned | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [opening, setOpening] = useState("");
  const now = useRef(pics);
  now.current = pics;

  const add = useCallback(async (files: File[]) => {
    const said: string[] = [];
    const made: Picture[] = [];
    let left = MAX_PICTURES - now.current.length;
    for (const f of files) {
      if (left <= 0) {
        said.push(`A figure can have ${MAX_PICTURES} pictures at most.`);
        break;
      }
      setOpening(`Opening ${f.name}…`);
      if (f.size > MAX_BYTES) {
        said.push(`${f.name} is larger than 50 MB.`);
        continue;
      }
      if (/\.tiff?$/i.test(f.name) || f.type === "image/tiff") {
        said.push(`${f.name} is a TIFF, and most browsers can’t open those. Save it as PNG in the program that made it, or in your picture viewer, and add that.`);
        continue;
      }
      try {
        let file = f;
        if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") {
          const v = await checkImage(f, STILL_IMAGES);
          if (!v.ok) {
            said.push(refusedText(v, ACCEPT));
            continue;
          }
          file = v.file;
        }
        const p = await openPicture(file);
        made.push(p);
        left--;
      } catch (e) {
        said.push(e instanceof Error && e.message.startsWith(f.name) ? e.message : `${f.name} can’t be opened. It may be damaged.`);
      }
    }
    setOpening("");
    setProblems(said);
    if (made.length) {
      setPics((was) => [...was, ...made].slice(0, MAX_PICTURES));
    }
  }, []);
  useHandoff(add);
  useEffect(() => () => now.current.forEach(closePicture), []);

  const notes = problems.length > 0 && (
    <div className="flex flex-col gap-2">
      {problems.map((t) => (
        <ErrorNote key={t} text={t} />
      ))}
    </div>
  );
  if (!pics.length)
    return (
      <div className="flex flex-col gap-4">
        {notes}
        <Dropzone accept={ACCEPT} onFiles={add} title="Drop the pictures for your figure" noun={["a picture", "pictures"]} hint={`PNG, JPG, SVG, PDF, WebP or HEIC, up to ${MAX_PICTURES} pictures. They stay on your device.`} />
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => {
              setProblems([]);
              const made = samplePictures().map(([name, c]) => fromPixels(name, c));
              setPics(made);
              setMark({ pic: made[1].id, at: SAMPLE_MARK });
            }}
          >
            Try the sample
          </Button>
        </div>
        <p role="status" className="text-center text-sm text-muted-foreground">
          {opening}
        </p>
      </div>
    );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {notes}
      <Editor
        pics={pics}
        mark={mark}
        onMark={setMark}
        opening={opening}
        onAdd={add}
        onPics={(next) => {
          for (const p of pics) if (!next.includes(p)) closePicture(p);
          setPics(next);
          setProblems([]);
        }}
      />
    </div>
  );
}

function Editor({ pics, mark: kept, onMark: onKept, opening, onAdd, onPics }: { pics: Picture[]; mark: Pinned | null; onMark: (m: Pinned) => void; opening: string; onAdd: (f: File[]) => void; onPics: (p: Picture[]) => void }) {
  const [id, setId] = useState<JournalId>("elsevier");
  const [wide, setWide] = useState(2);
  const [ownWidth, setOwnWidth] = useState(120);
  const [ownDpi, setOwnDpi] = useState(300);
  const [contents, setContents] = useState<Contents>("both");
  const [cols, setCols] = useState(2);
  const [gap, setGap] = useState(4);
  const [line, setLine] = useState<"width" | "height">("width");
  const [letters, setLetters] = useState<LetterStyle>("A");
  const [points, setPoints] = useState(10);
  const [see, setSee] = useState<See>("page");
  const [wantType, setType] = useState<FileType>("tiff");
  const [saving, setSaving] = useState<number | null>(null);
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  const j = JOURNALS[id];
  const width = j.widths ? j.widths[Math.min(wide, j.widths.length - 1)].mm : ownWidth;
  const dpi = id === "own" ? ownDpi : j.dpi[contents];
  const types = j.types ?? (Object.keys(TYPE_NAMES) as FileType[]);
  const type = types.includes(wantType) ? wantType : types[0];
  const l = useMemo(() => layout(pics, { width, cols, gap, line }), [pics, width, cols, gap, line]);
  const look = useMemo<FigureLook>(() => ({ letters, points }), [letters, points]);
  // The marker moves and shrinks with its picture, so its size in print is always the one in this layout.
  const ids = useMemo(() => pics.map((p) => p.id), [pics]);
  const mark = useMemo(() => kept && unpin(kept, ids, l), [kept, ids, l]);
  const onMark = (m: Mark) => onKept(pin(m, ids, l));
  const pt = mark ? letterPoints(mark[2], width) : null;
  const found = check(j, pics, l, { dpi, letters, pt });
  const bad = found.filter((x) => !x.ok).length;
  const many = pics.length > 1;
  const mixed = new Set(pics.map((p) => p.ratio.toFixed(2))).size > 1;
  const { open, input } = useFiles({ accept: [...ACCEPT, ".svg", ".heic", ".heif", ".pdf", ".tif", ".tiff"].join(","), multiple: true, on: saving == null, onFiles: (f) => onAdd(f) });
  // What was said about the last file isn't true of a changed figure.
  useEffect(() => setSaid(null), [l, look, dpi, type]);

  const openClose = () => {
    if (!mark) onMark([0.5, Math.min(l.h / l.w / 2, 0.4), 0.014]);
    setSee("close");
  };
  const save = async () => {
    const c = (stop.current = new AbortController());
    setSaving(0);
    setSaid(null);
    try {
      const blob = await saveFigure(type, pics, l, look, dpi, setSaving, c.signal);
      if (c.signal.aborted) return;
      downloadBlob(blob, `figure-1.${EXT[type]}`);
      const over = j.mb && blob.size > j.mb * 1e6;
      setSaid(
        over
          ? { text: `Saved, but the file is ${formatBytes(blob.size)}, and ${j.name} takes ${j.mb} MB at most. ${contents === "photo" ? "Use the narrower width, or leave out a picture." : "Choose Photos, which needs fewer pixels, or the narrower width."}`, bad: true }
          : { text: `Saved figure-1.${EXT[type]}, ${formatBytes(blob.size)}.` },
      );
    } catch (e) {
      if (!c.signal.aborted) setSaid({ text: e instanceof Error && /too large/.test(e.message) ? e.message : "The figure couldn’t be saved. Close other tabs to free up memory, then try again.", bad: true });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="flex flex-wrap items-start gap-4">
      {input}
      <Main label="Preview">
        <Segmented<See>
          label="View"
          className="max-sm:grid max-sm:grid-cols-2"
          value={see}
          options={[
            { value: "page", label: "On the page" },
            { value: "close", label: "Up close" },
            { value: "cvd", label: "Red-green blind" },
            { value: "grey", label: "Grey print" },
          ]}
          onChange={(v) => (v === "close" ? openClose() : setSee(v))}
        />
        {see === "page" ? <OnPage pics={pics} l={l} look={look} /> : <Close pics={pics} l={l} look={look} see={see} mark={see === "close" ? mark : null} onMark={onMark} />}
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">{bad ? `${bad} ${bad === 1 ? "thing" : "things"} to fix` : "Nothing to fix"}</h2>
            {see !== "close" && (
              <button type="button" onClick={openClose} className="rounded-sm text-sm font-medium underline decoration-input underline-offset-4 hover:decoration-current">
                {mark ? "Check another letter" : "Check the small letters"}
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-2.5 text-sm leading-relaxed">
            {found.map((x) => (
              <li key={(x.title ?? "") + x.text} className="flex items-start gap-2.5">
                {x.ok ? <Check className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> : <TriangleAlert className="mt-1 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-label="To fix" />}
                <span>
                  {x.title && <b className="font-semibold">{x.title} </b>}
                  {x.text}
                </span>
              </li>
            ))}
            {!mark && (
              <li className="flex items-start gap-2.5 text-muted-foreground">
                <span className="mt-1 size-4 shrink-0 rounded-full border-[1.5px] border-current opacity-50" aria-hidden="true" />
                The letters in your pictures aren’t checked yet.
              </li>
            )}
          </ul>
        </div>
      </Main>

      <Settings label="Settings">
        <Section title="Journal">
          <SelectMenu<JournalId> label="Where it’s going" value={id} items={(Object.keys(JOURNALS) as JournalId[]).map((k) => ({ value: k, label: JOURNALS[k].name }))} onChange={(v) => (setId(v), setWide(9))} />
          {j.widths ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">
                Width <span className="font-normal text-muted-foreground">{width} mm</span>
              </span>
              <Segmented label="Width" value={String(Math.min(wide, j.widths.length - 1))} options={j.widths.map((w, i) => ({ value: String(i), label: w.name.replace("1½ columns", "1½") }))} onChange={(v) => setWide(Number(v))} />
            </div>
          ) : (
            <Row label="Width">
              <Counter id="fig-width" label="Width" value={ownWidth} min={30} max={250} unit="mm" onChange={setOwnWidth} />
            </Row>
          )}
          {id === "own" ? (
            <Row label="Sharpness needed">
              <Counter id="fig-dpi" label="Sharpness needed" value={ownDpi} min={72} max={1200} step={50} unit="dpi" onChange={setOwnDpi} />
            </Row>
          ) : (
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">
                What’s in it <span className="font-normal text-muted-foreground">{dpi} dpi</span>
              </span>
              <Segmented<Contents>
                label="What’s in it"
                value={contents}
                options={[
                  { value: "photo", label: "Photos" },
                  { value: "line", label: "Drawings" },
                  { value: "both", label: "Both" },
                ]}
                onChange={setContents}
              />
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {j.from ? (
              <>
                From{" "}
                <a href={j.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
                  {j.from}
                </a>
                , read on {RULES_READ}. {j.note && `${j.note} `}Your journal’s own guide comes first.
              </>
            ) : (
              "Copy the numbers from the journal’s guide for authors."
            )}
          </p>
        </Section>
        <Section title="Pictures">
          <ul className="flex flex-col gap-2">
            {pics.map((p, i) => (
              <li key={p.id} className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumb} alt="" className="h-9 w-12 shrink-0 rounded-md border border-border bg-white object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  <span className="block text-[13px] text-muted-foreground">{p.pixels == null ? "Sharp at any size" : `${p.pixels} × ${p.height}`}</span>
                </span>
                {many && (
                  <Button variant="ghost" size="icon" className="size-8" disabled={!i} aria-label={`Move ${p.name} earlier`} onClick={() => onPics(pics.map((x, n) => (n === i - 1 ? p : n === i ? pics[i - 1] : x)))}>
                    <ArrowUp aria-hidden="true" />
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Remove ${p.name}`} onClick={() => onPics(pics.filter((x) => x !== p))}>
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          {pics.map((p) => p.note && <p key={p.id} className="text-xs leading-relaxed text-muted-foreground">{p.note}</p>)}
          <Button variant="outline" onClick={open} disabled={pics.length >= MAX_PICTURES || !!opening}>
            <Plus aria-hidden="true" /> {opening || "Add a picture"}
          </Button>
          {many && (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium">In a row</span>
                <Segmented label="In a row" value={String(Math.min(cols, pics.length))} options={[1, 2, 3, 4].filter((n) => n <= pics.length).map((n) => ({ value: String(n), label: String(n) }))} onChange={(v) => setCols(Number(v))} />
              </div>
              {mixed && cols > 1 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium">Pictures in a row have</span>
                  <Segmented
                    label="Pictures in a row have"
                    value={line}
                    options={[
                      { value: "width", label: "One width" },
                      { value: "height", label: "One height" },
                    ]}
                    onChange={setLine}
                  />
                </div>
              )}
              <Row label="Space between">
                <Counter id="fig-gap" label="Space between" value={gap} min={0} max={20} unit="mm" onChange={setGap} />
              </Row>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium">Letters</span>
                <Segmented<LetterStyle>
                  label="Letters"
                  value={letters}
                  options={[
                    { value: "A", label: "A" },
                    { value: "a", label: "a" },
                    { value: "(a)", label: "(a)" },
                    { value: "none", label: "None" },
                  ]}
                  onChange={setLetters}
                />
              </div>
              {letters !== "none" && (
                <Row label="Letter size">
                  <Counter id="fig-pt" label="Letter size" value={points} min={6} max={18} unit="pt" onChange={setPoints} />
                </Row>
              )}
            </>
          )}
        </Section>
        <Section title="Save as">
          <Segmented<FileType> label="Save as" value={type} options={types.map((t) => ({ value: t, label: TYPE_NAMES[t] }))} onChange={setType} />
          {saving == null ? (
            <Button size="lg" onClick={() => void save()}>
              <Download aria-hidden="true" /> Download the figure
            </Button>
          ) : (
            <Button size="lg" variant="outline" onClick={() => stop.current?.abort()}>
              <LoaderCircle className="animate-spin" aria-hidden="true" /> {Math.round(saving * 100)}%, stop
            </Button>
          )}
          <p className="text-center text-xs text-muted-foreground">
            {pixelsAt(l.w, dpi)} × {pixelsAt(l.h, dpi)} pixels at {dpi} dpi.
          </p>
          <p role="status" className={cn("text-center text-[13px] leading-relaxed empty:hidden", said?.bad ? "text-destructive" : "text-muted-foreground")}>
            {said?.text}
          </p>
        </Section>
      </Settings>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[13px] font-medium">{label}</span>
      {children}
    </div>
  );
}

/** The width of an element, kept up to date. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setW(el.clientWidth);
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}

/** The figure on a journal page, in one column or across both, at its size next to the text. */
function OnPage({ pics, l, look }: { pics: Picture[]; l: ReturnType<typeof layout>; look: FigureLook }) {
  const [ref, w] = useWidth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const k = w / PAGE_W;
  useEffect(() => {
    const c = canvas.current;
    if (!c || !k) return;
    const sharp = k * Math.min(2, window.devicePixelRatio || 1) * 1.5;
    c.width = Math.max(1, Math.round(l.w * sharp));
    c.height = Math.max(1, Math.round(l.h * sharp));
    paintFigure(c.getContext("2d")!, pics, l, look, c.width / l.w);
  }, [pics, l, look, k]);
  const one = l.w < 120;
  const text = <span className="min-h-0 flex-1" style={{ background: `repeating-linear-gradient(#d9dde3 0 ${1.1 * k}px, transparent ${1.1 * k}px ${4.3 * k}px)` }} />;
  const figure = (
    <span className="block shrink-0">
      <canvas ref={canvas} role="img" aria-label="Your figure on the page" className="mx-auto block" style={{ width: l.w * k, height: l.h * k }} />
      <span className="block text-[#333]" style={{ fontSize: 2.9 * k, lineHeight: 1.4, marginTop: 1.5 * k, marginBottom: 3 * k }}>
        <b>Figure 1.</b> Your caption goes here.
      </span>
    </span>
  );
  const column = { width: COLUMN * k, gap: 0 };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-center rounded-xl bg-muted p-3 sm:p-6">
        <div ref={ref} className="flex w-full max-w-[560px] flex-col overflow-hidden bg-white shadow-[0_2px_14px_rgb(0_0_0/0.16)]" style={{ aspectRatio: "210 / 297", padding: MARGIN * k }}>
          {!one && figure}
          <div className="flex min-h-0 flex-1 justify-between">
            <div className="flex flex-col" style={column}>
              {one && figure}
              {text}
            </div>
            <div className="flex flex-col" style={column}>
              {text}
            </div>
          </div>
        </div>
      </div>
      <p className="text-[13px] text-muted-foreground">The page is shown at {Math.round((k / (96 / 25.4)) * 100)}% of its printed size, on A4 paper.</p>
    </div>
  );
}

/** The figure across the whole card: as it is with the letter marker, for people who are red-green blind, or in greys. */
function Close({ pics, l, look, see, mark, onMark }: { pics: Picture[]; l: ReturnType<typeof layout>; look: FigureLook; see: See; mark: Mark | null; onMark: (m: Mark) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const hold = useRef<{ x: number; y: number; was: Mark } | null>(null);
  const tall = l.h / l.w;
  const pt = mark ? letterPoints(mark[2], l.w) : 0;

  useEffect(() => {
    const c = canvas.current!;
    c.width = 1500;
    c.height = Math.max(1, Math.round(1500 * tall));
    const x = c.getContext("2d", { willReadFrequently: see !== "close" })!;
    paintFigure(x, pics, l, look, c.width / l.w);
    if (see === "close") return;
    const d = x.getImageData(0, 0, c.width, c.height);
    simulate(d.data, visionMatrix(see === "cvd" ? "deutan" : "mono", 1));
    x.putImageData(d, 0, 0);
  }, [pics, l, look, see, tall]);

  // The marked letter, enlarged from the full picture.
  useEffect(() => {
    const c = glass.current;
    if (!c || !mark) return;
    const high = Math.max(0.02, mark[2] * 2.4) * l.w;
    const k = c.height / high;
    const from: [number, number] = [mark[0] * l.w - c.width / k / 2, (mark[1] + mark[2] / 2) * l.w - high / 2];
    const x = c.getContext("2d")!;
    paintFigure(x, pics, l, look, k, from);
    x.fillStyle = "#f25a18";
    for (const v of [mark[1], mark[1] + mark[2]]) x.fillRect(0, (v * l.w - from[1]) * k - 2, c.width, 4);
  }, [pics, l, look, mark]);

  const move = (x: number, y: number, h = mark![2]) => {
    const high = clamp(h, 0.002, Math.min(0.2, tall));
    onMark([clamp(x, 0, 1), clamp(y, 0, Math.max(0, tall - high)), high]);
  };
  return (
    <div className="flex flex-col gap-4">
      <div ref={box} className="relative overflow-hidden rounded-xl border border-border bg-white">
        <canvas ref={canvas} role="img" aria-label="Your figure" className="block h-auto w-full" />
        {mark && (
          <div
            ref={knob}
            tabIndex={0}
            role="slider"
            aria-label="Letter marker. Arrow keys move it, plus and minus change its height."
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Number(pt.toFixed(1))}
            aria-valuetext={`${pt.toFixed(1)} points`}
            className="absolute w-7 -translate-x-1/2 cursor-move touch-none border-y-2 border-[#f25a18] outline-offset-8"
            style={{ left: `${mark[0] * 100}%`, top: `${(mark[1] / tall) * 100}%`, height: `${(mark[2] / tall) * 100}%`, minHeight: 4 }}
            onPointerDown={(e) => {
              if (e.button) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              hold.current = { x: e.clientX, y: e.clientY, was: mark };
            }}
            onPointerMove={(e) => {
              const h = hold.current;
              if (!h) return;
              const w = box.current!.clientWidth;
              move(h.was[0] + (e.clientX - h.x) / w, h.was[1] + (e.clientY - h.y) / w);
            }}
            onPointerUp={() => (hold.current = null)}
            onPointerCancel={() => (hold.current = null)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 0.01 : 0.001;
              const [x, y, h] = mark;
              const to: Record<string, Mark> = { ArrowLeft: [x - step, y, h], ArrowRight: [x + step, y, h], ArrowUp: [x, y - step, h], ArrowDown: [x, y + step, h], "+": [x, y, h + 0.0005], "=": [x, y, h + 0.0005], "-": [x, y, h - 0.0005] };
              if (!to[e.key]) return;
              e.preventDefault();
              move(...to[e.key]);
            }}
          >
            {/* The handle hangs under the marker, so a finger doesn't cover the letter. */}
            <span aria-hidden="true" className="absolute left-1/2 top-full mt-1.5 grid size-9 -translate-x-1/2 place-items-center">
              <span className="size-4 rounded-full border-2 border-white bg-[#f25a18] shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" />
            </span>
          </div>
        )}
      </div>
      {mark ? (
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          <canvas ref={glass} width={640} height={320} role="img" aria-label="The marked letter, enlarged" className="h-auto w-full rounded-xl border border-border" />
          <div className="flex flex-col items-start gap-2">
            <p className="text-xl font-semibold tabular-nums">{pt.toFixed(1)} pt in print</p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">Drag the marker onto a capital letter or a number. Then set its height, so one line touches the top and the other the bottom.</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => move(mark[0], mark[1], mark[2] - 0.0005)}>
                Shorter
              </Button>
              <Button variant="outline" size="sm" onClick={() => move(mark[0], mark[1], mark[2] + 0.0005)}>
                Taller
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-[13px] leading-relaxed text-muted-foreground">{see === "cvd" ? "About 1 in 12 men can’t tell some reds and greens apart. Lines that look alike here need another colour, a dash or a label." : "How it looks on a black and white printer. Lines that look alike here need a dash or a label."}</p>
      )}
    </div>
  );
}
