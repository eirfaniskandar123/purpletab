"use client";

import { Camera, Download, GalleryHorizontalEnd, StepBack, StepForward, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Range, SwitchRow } from "@/components/tool/design/parts";
import { Counter } from "@/components/tool/text/Counter";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { makeZip } from "@/lib/file/zip";
import { canvasToBlob } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import type { Shot } from "@/lib/media/edit";
import { clock, fitSide, stem } from "@/lib/media/plan";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { useFilmstrip } from "./Filmstrip";
import { JobBar, messageOf, useJob } from "./MediaParts";
import { TimeInput } from "./Player";
import { type OpenVideo, PlayToggle, Screen, Strip, useStage, VideoPage, VideoTool } from "./Stage";

interface Kept {
  time: number;
  /** A small copy for the page. Full pictures are read again when they're saved. */
  small: HTMLCanvasElement;
}
/** Every kept picture is read again at full size for the download, so there has to be an end to it. */
const MAX_KEPT = 200;
const GAP = 14;
const LONG_SIDES = [1920, 1280, 640];

function copy(source: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(source, 0, 0, w, h);
  return c;
}

export function SaveFrame() {
  return <VideoTool title="Drop a video to take pictures from">{(media, onClose) => <Editor media={media} onClose={onClose} />}</VideoTool>;
}

function Editor({ media, onClose }: { media: OpenVideo; onClose: () => void }) {
  const { file, info } = media;
  const { width, height } = info.video;
  const film = useFilmstrip(file);
  const stage = useStage(media, { exact: true });
  const job = useJob();
  const { frames, shot, seek, pause, time } = stage;
  const [kept, setKept] = useState<Kept[]>([]);
  const [many, setMany] = useState(6);
  const [type, setType] = useState<"png" | "jpg">("png");
  const [quality, setQuality] = useState(90);
  const [long, setLong] = useState("full");
  const [sheet, setSheet] = useState(false);
  const [columns, setColumns] = useState(3);
  const [said, setSaid] = useState("");
  const [doing, setDoing] = useState("");

  const sizes = useMemo(
    () => [
      { value: "full", label: `${width} × ${height}, full size`, w: width, h: height },
      ...LONG_SIDES.filter((l) => l < Math.max(width, height)).map((l) => {
        const k = l / Math.max(width, height);
        const [w, h] = [Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))];
        return { value: String(l), label: `${w} × ${h}`, w, h };
      }),
    ],
    [width, height],
  );
  const size = sizes.find((s) => s.value === long) ?? sizes[0];
  const small = fitSide(width, height, 180);
  const cell = fitSide(width, height, 270);
  const here = shot?.time ?? time;
  const same = (a: number, b: number) => Math.abs(a - b) < 1e-3;

  /** Adds frames in order and leaves out the ones already there. Says how many were new. */
  const have = useRef(kept);
  const add = useCallback((shots: Kept[]) => {
    const all = [...have.current];
    for (const s of shots) if (all.length < MAX_KEPT && !all.some((k) => same(k.time, s.time))) all.push(s);
    const more = all.length - have.current.length;
    have.current = all.sort((a, b) => a.time - b.time);
    setKept(have.current);
    return more;
  }, []);
  const drop = (time: number | null) => {
    have.current = time === null ? [] : have.current.filter((k) => k.time !== time);
    setKept(have.current);
    if (!have.current.length) setSheet(false);
    keepButton.current?.focus({ preventScroll: true });
  };
  const keepButton = useRef<HTMLButtonElement>(null);
  const shrink = (s: Shot): Kept => ({ time: s.time, small: copy(s.canvas, small.width, small.height) });

  const keep = async () => {
    pause();
    // While it plays, the picture on screen is the browser's. The frame at this spot is read first.
    const at = stage.ref.current && stage.playing ? stage.ref.current.currentTime : time;
    try {
      const s = await frames((f) => f.at(at));
      if (!s) return setSaid("There's no picture at this spot.");
      if (have.current.length >= MAX_KEPT) return setSaid(`You can keep up to ${MAX_KEPT} frames at a time.`);
      setSaid(add([shrink(s)]) ? `Kept the frame at ${clock(s.time, 2)}.` : "You already kept this frame.");
    } catch (e) {
      job.setError(messageOf(e));
    }
  };
  const step = async (by: 1 | -1) => {
    pause();
    const s = await frames((f) => (by > 0 ? f.next(here) : f.before(here))).catch(() => null);
    if (s) seek(s.time);
  };
  const even = () => {
    pause();
    setDoing("Reading the frames…");
    return job.run(async ({ onProgress, signal }) => {
      const found: Kept[] = [];
      for (let i = 0; i < many; i++) {
        const s = await frames((f) => f.at(((i + 0.5) / many) * info.duration));
        if (signal.aborted) return;
        if (s) found.push(shrink(s));
        onProgress((i + 1) / many);
      }
      const n = add(found);
      setSaid(n ? `Added ${n} ${n === 1 ? "frame" : "frames"}.` : "Those frames are already kept.");
    });
  };

  const rows = Math.ceil(kept.length / columns);
  const cols = Math.min(columns, Math.max(1, kept.length));
  const sheetSize = { w: cols * cell.width + (cols + 1) * GAP, h: rows * cell.height + (rows + 1) * GAP };
  const place = (i: number) => [GAP + (i % cols) * (cell.width + GAP), GAP + Math.floor(i / cols) * (cell.height + GAP)] as const;
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const x = preview.current?.getContext("2d");
    if (!x) return;
    x.fillStyle = "#ffffff";
    x.fillRect(0, 0, sheetSize.w, sheetSize.h);
    kept.forEach((k, i) => x.drawImage(k.small, ...place(i), cell.width, cell.height));
  });

  const save = () => {
    pause();
    setDoing(kept.length > 1 ? "Saving the pictures…" : "Saving the picture…");
    const mime = type === "png" ? "image/png" : "image/jpeg";
    const name = (t: number) => `${stem(file.name)}-${clock(t, 2).replace(/[:.]/g, "-")}.${type}`;
    return job.run(async ({ onProgress, signal }) => {
      const full = async (t: number) => {
        const s = await frames((f) => f.at(t));
        if (!s) throw new Error("A frame couldn't be read. The file may be damaged.");
        return s;
      };
      const blob = (c: HTMLCanvasElement) => canvasToBlob(c, mime, type === "png" ? undefined : quality / 100);
      if (kept.length && sheet) {
        const c = document.createElement("canvas");
        [c.width, c.height] = [sheetSize.w, sheetSize.h];
        const x = c.getContext("2d")!;
        x.fillStyle = "#ffffff";
        x.fillRect(0, 0, c.width, c.height);
        x.imageSmoothingQuality = "high";
        for (const [i, k] of kept.entries()) {
          x.drawImage((await full(k.time)).canvas, ...place(i), cell.width, cell.height);
          if (signal.aborted) return;
          onProgress((i + 1) / kept.length);
        }
        return downloadBlob(await blob(c), `${stem(file.name)}-sheet.${type}`);
      }
      const times = kept.length ? kept.map((k) => k.time) : [here];
      const files: { name: string; data: Blob }[] = [];
      for (const [i, t] of times.entries()) {
        const s = await full(t);
        if (signal.aborted) return;
        files.push({ name: name(s.time), data: await blob(copy(s.canvas, size.w, size.h)) });
        onProgress((i + 1) / times.length);
      }
      if (files.length === 1) downloadBlob(files[0].data, files[0].name);
      else downloadBlob(await makeZip(files), `${stem(file.name)}-frames.zip`);
    });
  };

  const n = kept.length;
  return (
    <VideoPage
      media={media}
      film={film}
      onClose={onClose}
      job={job}
      main={
        <>
          <Screen stage={stage} label="The frame at this spot" />
          <Strip stage={stage} film={film} onStep={(by) => void step(by)} />
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="outline" size="icon" aria-label="One frame back" onClick={() => void step(-1)}>
              <StepBack />
            </Button>
            <PlayToggle stage={stage} />
            <Button variant="outline" size="icon" aria-label="One frame forward" onClick={() => void step(1)}>
              <StepForward />
            </Button>
            <label className="flex items-center gap-2 text-sm">
              Time
              <TimeInput value={here} decimals={2} onCommit={(t) => (pause(), seek(t))} className="w-28" />
            </label>
            <Button ref={keepButton} variant="outline" className="ml-auto border-foreground bg-foreground text-background hover:bg-foreground/85" onClick={() => void keep()}>
              <Camera /> Keep this frame
            </Button>
          </div>
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Kept frames{n > 0 && ` (${n})`}</h2>
              {n > 0 && (
                <button type="button" onClick={() => drop(null)} className="text-sm underline underline-offset-4 hover:text-muted-foreground">
                  Remove all
                </button>
              )}
            </div>
            {!n ? (
              <p className="text-sm text-muted-foreground">Stop where you like the picture, then keep it. You can keep as many as you want.</p>
            ) : sheet ? (
              <canvas ref={preview} width={sheetSize.w} height={sheetSize.h} role="img" aria-label="All kept frames on one sheet" className="mx-auto h-auto max-h-[70vh] w-auto max-w-full rounded-lg border border-border" />
            ) : (
              <ul aria-label="Kept frames" className="grid max-h-[34rem] grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3 overflow-y-auto p-0.5">
                {kept.map((k) => (
                  <li key={k.time} className="relative">
                    <button
                      type="button"
                      aria-pressed={same(k.time, here)}
                      aria-label={`Go to ${clock(k.time, 2)}`}
                      onClick={() => (pause(), seek(k.time))}
                      className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-border p-1.5 text-[13px] transition hover:border-input aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
                    >
                      <Small canvas={k.small} />
                      <span className="font-mono tabular-nums">{clock(k.time, 2)}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove the frame at ${clock(k.time, 2)}`}
                      onClick={() => drop(k.time)}
                      className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-lg bg-black/70 text-white hover:bg-black"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p role="status" className={cn("text-sm text-muted-foreground", !said && "sr-only")}>
            {said}
          </p>
        </>
      }
      settings={
        <>
          <Section title="Pick for me">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="frame-count" className="text-[13px] font-medium">
                How many
              </label>
              <Counter id="frame-count" label="How many" value={many} onChange={setMany} min={2} max={40} unit="frames" />
            </div>
            <Button variant="outline" onClick={() => void even()}>
              <GalleryHorizontalEnd /> Keep evenly spaced frames
            </Button>
          </Section>
          <Section title="Picture">
            <Segmented
              label="File type"
              value={type}
              options={[
                { value: "png", label: "PNG" },
                { value: "jpg", label: "JPG" },
              ]}
              onChange={setType}
            />
            {type === "jpg" ? <Range label="Quality" min={50} max={100} step={5} unit="%" value={quality} onChange={setQuality} /> : <p className="text-xs leading-relaxed text-muted-foreground">PNG keeps every detail. JPG is much smaller.</p>}
            {!(sheet && n) && <SelectMenu label="Size" value={size.value} onChange={setLong} items={sizes} />}
          </Section>
          <Section title="Sheet">
            <SwitchRow id="frame-sheet" label="All on one sheet" hint={n ? "One picture with every kept frame in a grid." : "Keep some frames first. They go in a grid on one picture."} checked={sheet && n > 0} onChange={(on) => n > 0 && setSheet(on)} />
            {sheet && n > 0 && (
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="frame-columns" className="text-[13px] font-medium">
                  In a row
                </label>
                <Counter id="frame-columns" label="In a row" value={columns} onChange={setColumns} min={1} max={6} />
              </div>
            )}
          </Section>
        </>
      }
      action={
        job.busy ? (
          <JobBar progress={job.progress!} label={doing} onCancel={job.cancel} />
        ) : (
          <>
            <Button size="lg" onClick={() => void save()}>
              <Download /> {!n ? "Download this frame" : sheet ? "Download the sheet" : n === 1 ? "Download 1 picture" : `Download ${n} pictures`}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {sheet && n ? `One ${type.toUpperCase()}, ${n} ${n === 1 ? "frame" : "frames"} in ${rows} ${rows === 1 ? "row" : "rows"}.` : n > 1 ? `In one ZIP. Each is ${size.w} × ${size.h}.` : `${size.w} × ${size.h} ${type.toUpperCase()}.`}
            </p>
          </>
        )
      }
    />
  );
}

function Small({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ref.current?.getContext("2d")?.drawImage(canvas, 0, 0);
  }, [canvas]);
  return <canvas ref={ref} width={canvas.width} height={canvas.height} aria-hidden="true" className="h-auto max-h-40 w-auto max-w-full rounded-lg" />;
}
