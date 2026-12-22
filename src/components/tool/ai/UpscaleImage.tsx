"use client";

/**
 * Upscale image: makes a small picture two or four times as large with AI, on the visitor's own device. Large pictures
 * are enlarged a part at a time, because the result is sixteen times the pixels.
 */
import { ArrowLeft, Crop, Download, ImageUpscale, LoaderCircle, TriangleAlert } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CompareView } from "@/components/tool/CompareView";
import { Block, Main, Range, Settings } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { Dropzone } from "@/components/tool/Dropzone";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { ErrorNote } from "@/components/tool/media/MediaParts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { small as smallDevice } from "@/lib/ai/pool";
import { firstFrame, type Frame, framePixels, moveFrame, paperFor, SCALE, sizeFrame, type Tile, tiles } from "@/lib/ai/upscale";
import { canHold, drop, enlarge, paint, savePicture, type SaveType, type Small, takePart } from "@/lib/ai/upscale-draw";
import { decode } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";
import { STILL_PHOTOS } from "@/tools/registry";
import { AiError, aiMessage, FirstNote, sampleFile, useAi, WaitBlock } from "./parts";

const MAX_BYTES = 50 * 1024 * 1024;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface Source {
  name: string;
  image: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  type: string;
}
interface Result {
  small: Small;
  big: HTMLCanvasElement;
}

export function UpscaleImage() {
  const [source, setSource] = useState<Source | null>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [small, setSmall] = useState<Small | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(2_000_000);
  const { wait, run, cancel } = useAi(["upscale"]);
  const held = useRef<{ source: Source | null; small: Small | null; big: HTMLCanvasElement | null }>({ source: null, small: null, big: null });
  const turn = useRef(0);

  useEffect(() => {
    if (smallDevice()) setLimit(1_000_000);
  }, []);

  const clearResult = useCallback(() => {
    drop(held.current.big);
    drop(held.current.small?.canvas);
    held.current.big = held.current.small = null;
    setResult(null);
    setSmall(null);
    setDone(new Set());
  }, []);
  const close = useCallback(() => {
    turn.current++;
    cancel();
    clearResult();
    if (held.current.source?.image instanceof ImageBitmap) held.current.source.image.close();
    held.current.source = null;
    setSource(null);
    setFrame(null);
    setError("");
  }, [cancel, clearResult]);
  useEffect(() => close, [close]);

  /** Enlarges a part of the picture, or all of it. */
  const start = useCallback(
    async (s: Source, f: Frame | null) => {
      const me = ++turn.current;
      cancel();
      clearResult();
      setError("");
      const p = f ? framePixels(f, s.width, s.height) : { x: 0, y: 0, w: s.width, h: s.height };
      try {
        if (!canHold(p.w * SCALE, p.h * SCALE)) {
          const less = Math.min(1_000_000, (p.w * p.h) / 2);
          setLimit(less);
          setFrame(firstFrame(s.width, s.height, less));
          throw new AiError("This browser can’t hold a picture that large. Choose a smaller part.");
        }
        const part = takePart(s.image, p.x, p.y, p.w, p.h);
        held.current.small = part;
        setSmall(part);
        const big = await run(({ pool, onDone }) => {
          setDone(new Set());
          onDone(0);
          return enlarge(part, pool, (n, total, t) => {
            onDone(n / total);
            setDone((was) => new Set(was).add(tileKey(t)));
          });
        });
        if (me !== turn.current) return drop(big);
        held.current.big = big;
        setResult({ small: part, big });
      } catch (e) {
        if (me !== turn.current) return;
        clearResult();
        setError(aiMessage(e));
      }
    },
    [cancel, clearResult, run],
  );

  const open = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      if (files.length > 1) return setError("Drop one picture at a time.");
      if (f.size > MAX_BYTES) return setError(`${f.name} is ${formatBytes(f.size)}. The limit is 50 MB.`);
      setOpening(true);
      try {
        const v = await checkImage(f, STILL_PHOTOS);
        if (!v.ok) return setError(refusedText(v, STILL_PHOTOS));
        const d = await decode(v.file).catch(() => {
          throw new AiError(`${f.name} can’t be opened. It may be damaged.`);
        });
        close();
        const s: Source = { name: f.name, image: d.source, width: d.width, height: d.height, type: v.file.type };
        held.current.source = s;
        setSource(s);
        const most = smallDevice() ? 1_000_000 : 2_000_000;
        if (s.width * s.height > most) setFrame(firstFrame(s.width, s.height, most));
        else void start(s, null);
      } catch (e) {
        setError(aiMessage(e));
      } finally {
        setOpening(false);
      }
    },
    [close, start],
  );
  useHandoff(open);
  const { input } = useFiles({ accept: "image/*", on: !!source, onFiles: open });

  if (!source)
    return (
      <div className="flex flex-col gap-4">
        <ErrorNote text={error} />
        <Dropzone accept={STILL_PHOTOS} onFiles={open} multiple={false} title={opening ? "Opening the picture…" : "Drop a small picture"} noun={["a picture", "pictures"]} hint="JPG, PNG, WebP or HEIC. It stays on your device." />
        <FirstNote names={["upscale"]} busy={opening} onSample={() => void sampleFile("turtle.jpg", "turtle.jpg", "image/jpeg").then((f) => open([f]), (e) => setError(aiMessage(e)))} />
      </div>
    );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {input}
      <ErrorNote text={error} />
      <div className="flex flex-wrap items-start gap-4">
        {result ? (
          <Done source={source} result={result} onClose={close} onPart={frame ? clearResult : undefined} />
        ) : wait && small ? (
          <>
            <Main label="Your picture">
              <Working small={small} done={done} />
            </Main>
            <Settings label="Progress">
              <WaitBlock wait={wait} doing="Making it larger" label={(p) => partLabel(p, tiles(small.canvas.width, small.canvas.height).length)} onCancel={() => (frame ? (cancel(), clearResult()) : close())} />
            </Settings>
          </>
        ) : (
          <Choose source={source} frame={frame} limit={limit} onFrame={setFrame} onGo={() => void start(source, frame)} onClose={close} />
        )}
      </div>
    </div>
  );
}

const tileKey = (t: Tile) => `${t.x}.${t.y}`;
const partLabel = (done: number, total: number) => `Part ${Math.min(total, Math.round(done * total) + 1)} of ${total}`;

/** The picture with a veil over it that clears as each part is done. */
function Working({ small, done }: { small: Small; done: Set<string> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height } = small.canvas;
  useLayoutEffect(() => {
    const c = ref.current!;
    [c.width, c.height] = [width, height];
    c.getContext("2d")!.drawImage(small.canvas, 0, 0);
  }, [small, width, height]);
  return (
    <div className="relative mx-auto max-w-full overflow-hidden rounded-lg bg-checker" style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, ${Math.round((520 * width) / height)}px)` }}>
      <canvas ref={ref} role="img" aria-label="Your picture" className="block size-full" />
      <div aria-hidden="true" className="absolute inset-0">
        {tiles(width, height).map((t) => (
          <i
            key={tileKey(t)}
            className={`absolute bg-card/70 outline outline-1 -outline-offset-1 outline-border transition-opacity duration-500 ${done.has(tileKey(t)) ? "opacity-0" : ""}`}
            style={{ left: `${((t.x + t.crop[0]) / width) * 100}%`, top: `${((t.y + t.crop[1]) / height) * 100}%`, width: `${(t.crop[2] / width) * 100}%`, height: `${(t.crop[3] / height) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/** A picture that's too large to enlarge in one go: pick the part that matters. */
function Choose({ source, frame, limit, onFrame, onGo, onClose }: { source: Source; frame: Frame | null; limit: number; onFrame: (f: Frame) => void; onGo: () => void; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef<{ x: number; y: number; frame: Frame; size: boolean } | null>(null);
  const { width, height } = source;
  useLayoutEffect(() => {
    const c = ref.current!;
    const k = Math.min(1, 1400 / Math.max(width, height));
    [c.width, c.height] = [Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))];
    const x = c.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    x.drawImage(source.image, 0, 0, c.width, c.height);
  }, [source, width, height]);

  const part = frame && framePixels(frame, width, height);
  const over = !!part && part.w * part.h > limit;
  const most = limit >= 1_950_000 ? "2 megapixels" : limit >= 950_000 ? "1 megapixel" : `${(limit / 1_000_000).toFixed(1)} megapixels`;
  const least = Math.min(0.5, 24 / Math.min(width, height));
  const paper = paperFor(width, height);

  const down = (size: boolean) => (e: PointerEvent) => {
    if (e.button || !frame) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    hold.current = { x: e.clientX, y: e.clientY, frame, size };
  };
  const move = (e: PointerEvent) => {
    const h = hold.current;
    const r = box.current?.getBoundingClientRect();
    if (!h || !r?.width) return;
    const [dx, dy] = [(e.clientX - h.x) / r.width, (e.clientY - h.y) / r.height];
    onFrame(h.size ? sizeFrame(h.frame, h.frame.size + (dx + dy) / 2, least) : moveFrame(h.frame, dx, dy));
  };
  const up = () => (hold.current = null);
  const key = (e: KeyboardEvent) => {
    if (!frame) return;
    const by = e.shiftKey ? 0.05 : 0.01;
    const to = { ArrowLeft: moveFrame(frame, -by, 0), ArrowRight: moveFrame(frame, by, 0), ArrowUp: moveFrame(frame, 0, -by), ArrowDown: moveFrame(frame, 0, by), "+": sizeFrame(frame, frame.size + 0.02, least), "=": sizeFrame(frame, frame.size + 0.02, least), "-": sizeFrame(frame, frame.size - 0.02, least) }[e.key];
    if (!to) return;
    e.preventDefault();
    onFrame(to);
  };

  return (
    <>
      <Main label="Your picture">
        <Head source={source} onClose={onClose} />
        <div ref={box} className="relative mx-auto max-w-full overflow-hidden rounded-lg bg-checker" style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, ${Math.round((520 * width) / height)}px)` }}>
          <canvas ref={ref} role="img" aria-label="Your picture" className="block size-full" />
          {frame && (
            <div
              tabIndex={0}
              role="group"
              aria-label="The part to enlarge. Arrow keys move it, plus and minus change its size"
              onKeyDown={key}
              onPointerDown={down(false)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              className="absolute cursor-move touch-none border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_9999px_rgb(0_0_0/0.45)]"
              style={{ left: `${frame.x * 100}%`, top: `${frame.y * 100}%`, width: `${frame.size * 100}%`, height: `${frame.size * 100}%` }}
            >
              <i aria-hidden="true" onPointerDown={down(true)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="absolute -bottom-0.5 -right-0.5 grid size-9 cursor-nwse-resize touch-none place-items-end">
                <b className="size-4 rounded-tl-md bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
              </i>
            </div>
          )}
        </div>
        {frame && <p className="text-[13px] text-muted-foreground">Drag the frame to move it. Drag its corner to change the size.</p>}
      </Main>
      <Settings label="What to enlarge">
        <Block>
          {frame && part ? (
            <>
              <h2 className="text-sm font-semibold">This picture is already large</h2>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                It has {width} × {height} pixels{paper ? `, enough for a sharp ${paper} print` : ""}. Enlarging all of it needs more memory than a browser tab has.
              </p>
              <p className="text-[13px] leading-relaxed text-muted-foreground">Choose the part you want instead, up to {most}.</p>
              <p className="flex flex-col gap-0.5 rounded-xl bg-surface px-3.5 py-3">
                <b className="text-[15px] font-semibold tabular-nums">
                  {part.w} × {part.h} becomes {part.w * 2} × {part.h * 2}
                </b>
                <span role="status" className="text-[13px] text-muted-foreground">
                  {over ? "Make the frame smaller to go on." : "The time left shows once it starts."}
                </span>
              </p>
            </>
          ) : (
            <h2 className="text-sm font-semibold">Ready to try again</h2>
          )}
          <Button size="lg" disabled={over} onClick={onGo}>
            <ImageUpscale /> {frame ? "Enlarge this part" : "Enlarge the picture"}
          </Button>
          <Button variant="outline" onClick={onClose}>
            Choose another picture
          </Button>
        </Block>
      </Settings>
    </>
  );
}

function Head({ source, size, onClose }: { source: Source; size?: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-semibold">{source.name}</p>
        <p className="text-sm tabular-nums text-muted-foreground">{size ?? `${source.width} × ${source.height}`}</p>
      </div>
      <Button variant="ghost" size="sm" className="shrink-0" onClick={onClose}>
        <ArrowLeft /> Another picture
      </Button>
    </div>
  );
}

function Done({ source, result, onClose, onPart }: { source: Source; result: Result; onClose: () => void; onPart?: () => void }) {
  const { small, big } = result;
  const { width, height } = small.canvas;
  const [see, setSee] = useState<"slide" | "near">("slide");
  const [by, setBy] = useState<"2" | "4">("2");
  const [detail, setDetail] = useState(50);
  const [webp, setWebp] = useState(true);
  const [type, setType] = useState<SaveType>(small.clear || source.type === "image/png" ? "png" : source.type === "image/webp" ? "webp" : "jpg");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    // Safari can't write WebP. It would save a PNG with the wrong name.
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    if (c.toDataURL("image/webp").startsWith("data:image/webp")) return;
    setWebp(false);
    setType((t) => (t === "webp" ? "png" : t));
  }, []);
  const n = Number(by);

  const save = async () => {
    setSaving(true);
    setProblem("");
    try {
      await new Promise((r) => setTimeout(r, 30)); // lets the button change first
      const blob = await savePicture(small, big, { by: n, detail: detail / 100, type });
      downloadBlob(blob, `${source.name.replace(/\.[^./\\]+$/, "") || "picture"}-${by}x.${type}`);
    } catch {
      setProblem(by === "4" ? "Your device ran out of memory while saving. Try 2×." : "Your device ran out of memory while saving. Close some tabs and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Main label="Before and after">
        <Head source={source} size={`${width} × ${height}${onPart ? " part" : ""}`} onClose={onClose} />
        <Segmented label="How to look" value={see} onChange={setSee} className="max-w-sm" options={[{ value: "slide", label: "Slide to compare" }, { value: "near", label: "Up close" }]} />
        {see === "slide" ? <Slide small={small} big={big} detail={detail / 100} /> : <Near small={small} big={big} detail={detail / 100} by={n} />}
      </Main>
      <Settings label="Settings">
        <Block>
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">Size</h2>
            <Segmented label="Size" value={by} onChange={setBy} options={[{ value: "2", label: "2× larger" }, { value: "4", label: "4× larger" }]} />
            <p className="text-[13px] tabular-nums text-muted-foreground">
              {width * n} × {height * n} pixels
            </p>
          </div>
          <Range label="AI detail" min={0} max={100} step={5} unit="%" value={detail} onChange={setDetail} />
          <p className="text-[13px] leading-relaxed text-muted-foreground">More looks sharper. Less looks closer to your photo, which suits faces.</p>
        </Block>
        <Block>
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Small letters can change shape. Don’t rely on this for documents, number plates or serial numbers.
          </p>
        </Block>
        <Block>
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">Save as</h2>
            <Segmented label="Save as" value={type} onChange={setType} options={[{ value: "jpg", label: "JPG" }, { value: "png", label: "PNG" }, ...(webp ? [{ value: "webp" as const, label: "WebP" }] : [])]} />
            {small.clear && type === "jpg" && <p className="text-[13px] leading-relaxed text-muted-foreground">JPG can’t be see-through, so the empty parts turn white.</p>}
          </div>
          <Button size="lg" onClick={() => void save()} disabled={saving}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Download />} {saving ? "Saving…" : "Download"}
          </Button>
          <ErrorNote text={problem} />
          {onPart && (
            <Button variant="outline" onClick={onPart}>
              <Crop /> Choose another part
            </Button>
          )}
        </Block>
      </Settings>
    </>
  );
}

function Slide({ small, big, detail }: { small: Small; big: HTMLCanvasElement; detail: number }) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  const { width, height } = small.canvas;
  useLayoutEffect(() => {
    const k = Math.min(SCALE, 1600 / Math.max(width, height));
    for (const [c, d] of [[before.current!, 0], [after.current!, detail]] as const) {
      [c.width, c.height] = [Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))];
      paint(c, small, big, d, { x: 0, y: 0, w: width, h: height });
    }
  }, [small, big, detail, width, height]);
  return <CompareView width={width} height={height} maxHeight={560} before={<canvas ref={before} className="block size-full" />} after={<canvas ref={after} className="block size-full" />} />;
}

/** The same small part of both, at its real size on the screen. */
function Near({ small, big, detail, by }: { small: Small; big: HTMLCanvasElement; detail: number; by: number }) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  const [at, setAt] = useState<[number, number]>([0.4, 0.45]);
  const [side, setSide] = useState(0);
  const hold = useRef<{ x: number; y: number; at: [number, number] } | null>(null);
  const { width, height } = small.canvas;
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setSide(Math.round(e.contentRect.width)));
    o.observe(before.current!);
    return () => o.disconnect();
  }, []);
  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  // How much of the small picture fits: one pixel of the result is one on the screen, or larger when the picture is small.
  const px = side * dpr;
  const zoom = Math.max(by, px / Math.max(1, Math.min(width, height)), px / (Math.max(width, height) * 0.4));
  const span = px / zoom || 1;
  const half: [number, number] = [Math.min(0.5, span / width / 2), Math.min(0.5, span / height / 2)];
  const x = clamp(at[0], half[0], 1 - half[0]);
  const y = clamp(at[1], half[1], 1 - half[1]);
  useLayoutEffect(() => {
    if (!px) return;
    for (const [c, d] of [[before.current!, 0], [after.current!, detail]] as const) {
      c.width = c.height = px;
      paint(c, small, big, d, { x: x * width - span / 2, y: y * height - span / 2, w: span, h: span });
    }
  }, [small, big, detail, px, span, x, y, width, height]);

  const drag = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      hold.current = { x: e.clientX, y: e.clientY, at: [x, y] };
    },
    onPointerMove: (e: PointerEvent) => {
      const h = hold.current;
      if (h && side) setAt([h.at[0] - (((e.clientX - h.x) / side) * span) / width, h.at[1] - (((e.clientY - h.y) / side) * span) / height]);
    },
    onPointerUp: () => (hold.current = null),
    onPointerCancel: () => (hold.current = null),
  };
  const look = "block aspect-square w-full cursor-grab touch-none rounded-lg bg-checker active:cursor-grabbing";
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <figure className="flex min-w-0 flex-col gap-1.5">
          <canvas
            ref={before}
            {...drag}
            tabIndex={0}
            role="img"
            aria-label="Before, up close. Drag or use the arrow keys to look around"
            className={look}
            onKeyDown={(e) => {
              const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
              if (!d) return;
              e.preventDefault();
              setAt([x + (d[0] * span) / width / 5, y + (d[1] * span) / height / 5]);
            }}
          />
          <figcaption className="text-center text-[13px] text-muted-foreground">Before</figcaption>
        </figure>
        <figure className="flex min-w-0 flex-col gap-1.5">
          <canvas ref={after} {...drag} role="img" aria-label="After, up close" className={look} />
          <figcaption className="text-center text-[13px] text-muted-foreground">After</figcaption>
        </figure>
      </div>
      <p className="text-[13px] text-muted-foreground">Drag either picture to look around.</p>
    </div>
  );
}
