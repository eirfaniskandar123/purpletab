"use client";

import { Download, Pause, Play, RefreshCw, Undo2 } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/image/process";
import type { Frame, Size } from "@/lib/media/draw";
import type { Frames, Shot } from "@/lib/media/edit";
import type { MediaInfo } from "@/lib/media/engine";
import { clock } from "@/lib/media/plan";
import { cn, formatBytes } from "@/lib/utils";
import { type Film, Filmstrip, FilmThumb } from "./Filmstrip";
import { describeMedia, ErrorNote, JobBar, loadEdit, MediaIntake, type OpenMedia, useBlobUrl, type useJob } from "./MediaParts";
import { Player } from "./Player";

/** An open file that surely has a picture. */
export type OpenVideo = OpenMedia & { info: MediaInfo & { video: NonNullable<MediaInfo["video"]> } };

/** The drop zone, then the tool. A video this browser can't read is turned away before any work goes into it. */
export function VideoTool({ title, children }: { title: string; children: (media: OpenVideo, onClose: () => void) => ReactNode }) {
  const [media, setMedia] = useState<OpenVideo | null>(null);
  const open = useCallback((m: OpenMedia) => {
    if (!m.info.video?.readable) throw new Error(`This browser can't read the picture in ${m.file.name}, which is ${m.info.video?.codec}. Try the newest Chrome or Edge, or Safari 26 or later.`);
    setMedia(m as OpenVideo);
  }, []);
  return media ? children(media, () => setMedia(null)) : <MediaIntake only="video" onOpen={open} title={title} />;
}

/* ---------------- Exact frames ---------------- */

/** The engine's own frames, opened on first use. One question is answered at a time. */
export function useFrames(file: File) {
  const open = useRef<Promise<Frames> | null>(null);
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(
    () => () => {
      void open.current?.then((f) => f.close()).catch(() => {});
      open.current = null;
    },
    [file],
  );
  return useCallback(
    <T,>(ask: (f: Frames) => Promise<T>): Promise<T> => {
      const answer = tail.current.then(async () => ask(await (open.current ??= loadEdit().then((e) => e.openFrames(file)))));
      tail.current = answer.catch(() => {});
      return answer;
    },
    [file],
  );
}

/* ---------------- Playing ---------------- */

interface StageOptions {
  rate?: number;
  /** Voices keep their pitch at other speeds. */
  keepPitch?: boolean;
  muted?: boolean;
  /** Shows the engine's own frame whenever the video stands still, so what's on screen is what gets saved. */
  exact?: boolean;
  onEnd?: () => void;
}

/** Everything about the open video on the page: where it is, whether it plays, and the picture showing now. */
export function useStage({ file, info }: OpenVideo, { rate = 1, keepPitch = true, muted = false, exact = false, onEnd }: StageOptions = {}) {
  const ref = useRef<HTMLVideoElement>(null);
  const url = useBlobUrl(file);
  const frames = useFrames(file);
  const duration = info.duration;
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [broken, setBroken] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  /** Goes up when the video element has a new picture while standing still. */
  const [fresh, setFresh] = useState(0);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });

  useEffect(() => {
    if (!playing) return;
    let id = requestAnimationFrame(function tick() {
      if (ref.current) setTime(Math.min(duration, ref.current.currentTime));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, duration]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.preservesPitch = keepPitch;
    el.muted = muted;
    // Loading a file sets the speed back to the default one.
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
  }, [rate, keepPitch, muted, url]);

  const still = (exact || broken) && !playing;
  const wanted = useRef<number | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!still) {
      wanted.current = null;
      return;
    }
    // While dragging, only the newest spot matters. The ones in between are skipped.
    const running = wanted.current !== null;
    wanted.current = time;
    if (running) return;
    void (async () => {
      while (wanted.current !== null && alive.current) {
        const t: number = wanted.current;
        const s = await frames((f) => f.at(t)).catch(() => null);
        if (alive.current && s && wanted.current !== null) setShot(s);
        if (wanted.current === t) wanted.current = null;
      }
    })();
  }, [still, time, frames]);

  const pause = useCallback(() => ref.current?.pause(), []);
  const play = useCallback(() => void ref.current?.play().catch(() => setPlaying(false)), []);
  const toggle = useCallback(() => {
    if (broken) return;
    if (ref.current?.paused) play();
    else pause();
  }, [broken, play, pause]);
  const seek = useCallback(
    (t: number) => {
      const at = Math.max(0, Math.min(duration, t));
      setTime(at);
      // At the very end some browsers show nothing, so the last picture is asked for a moment earlier.
      if (ref.current) ref.current.currentTime = Math.min(at, Math.max(0, duration - 0.01));
    },
    [duration],
  );
  const showing = still ? shot : null;
  /** The picture on screen, ready to draw somewhere else. */
  const frame = useCallback((): Frame | null => {
    if (showing) {
      const c = showing.canvas;
      return { w: c.width, h: c.height, draw: (x, a, b) => x.drawImage(c, a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h) };
    }
    const el = ref.current;
    if (!el || el.readyState < 2 || !el.videoWidth) return null;
    return { w: el.videoWidth, h: el.videoHeight, draw: (x, a, b) => x.drawImage(el, a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h) };
  }, [showing]);

  const update = useCallback(() => setFresh((n) => n + 1), []);
  const props = useMemo(
    () => ({
      src: url || undefined,
      onPlay: () => {
        setPlaying(true);
        setShot(null); // or the old picture would flash up at the next pause
      },
      onPause: () => setPlaying(false),
      onEnded: () => {
        setPlaying(false);
        setTime(duration);
        end.current?.();
      },
      onError: () => {
        if (!ref.current?.error) return;
        setBroken(true);
        setPlaying(false);
      },
      onSeeked: update,
      onLoadedData: update,
    }),
    [url, duration, update],
  );
  return { ref, props, frames, frame, shot: showing, fresh, playing, time, broken, duration, play, pause, toggle, seek, size: { w: info.video.width, h: info.video.height } };
}
export type StageState = ReturnType<typeof useStage>;

export type Paint = (x: CanvasRenderingContext2D, size: Size, t: number) => void;
export interface Handles {
  /** Says whether the drag starts here. Spots run from 0 to 1. */
  grab: (x: number, y: number) => boolean;
  drag: (x: number, y: number) => void;
  /** Arrow keys: -1, 0 or 1 each way, times 5 with Shift. */
  nudge: (x: number, y: number) => void;
}

/** The video, with a drawing on top. Pass a stable `paint`: a new one draws again. */
export function Screen({ stage, paint, label, handles, className }: { stage: StageState; paint?: Paint; label: string; handles?: Handles; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const held = useRef(false);
  const pressed = useRef(false);
  const { size, shot, time } = stage;
  // Sharp enough for a large screen, and small enough to draw on every frame.
  const k = Math.min(1.5, 1440 / Math.max(size.w, size.h));
  const [w, h] = [Math.round(size.w * k), Math.round(size.h * k)];
  useLayoutEffect(() => {
    const x = canvas.current?.getContext("2d");
    if (!x) return;
    x.clearRect(0, 0, w, h);
    if (shot) x.drawImage(shot.canvas, 0, 0, w, h);
    paint?.(x, { w, h }, time);
  }, [paint, shot, time, w, h]);

  const spot = (e: PointerEvent): [number, number] => {
    const r = canvas.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const down = (e: PointerEvent) => {
    if (e.button) return;
    pressed.current = true;
    if (!handles?.grab(...spot(e))) return;
    held.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === " ") {
      e.preventDefault();
      return stage.toggle();
    }
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by || !handles) return;
    e.preventDefault();
    const n = e.shiftKey ? 5 : 1;
    handles.nudge(by[0] * n, by[1] * n);
  };
  const style: CSSProperties = { aspectRatio: `${size.w} / ${size.h}`, width: `min(100%, ${(56 * size.w) / size.h}vh)` };
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-2", className)}>
      <div className="relative mx-auto overflow-hidden rounded-xl bg-black" style={style}>
        <video ref={stage.ref} playsInline preload="auto" tabIndex={-1} aria-hidden="true" className={cn("size-full object-fill", stage.broken && "hidden")} {...stage.props} />
        <canvas
          ref={canvas}
          width={w}
          height={h}
          tabIndex={0}
          role={handles ? "application" : "img"}
          aria-label={label}
          className={cn("absolute inset-0 size-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", handles ? "cursor-move touch-none" : "cursor-pointer")}
          onPointerDown={down}
          onPointerMove={(e) => held.current && handles?.drag(...spot(e))}
          onPointerUp={() => {
            if (pressed.current && !held.current) stage.toggle();
            pressed.current = held.current = false;
          }}
          onPointerCancel={() => (pressed.current = held.current = false)}
          onKeyDown={key}
        />
      </div>
      {stage.broken && <p className="text-center text-xs text-muted-foreground">This browser can&apos;t play this file, so you see single pictures instead. The tool still works.</p>}
    </div>
  );
}

/* ---------------- The strip ---------------- */

const HANDLE =
  "absolute inset-y-0 z-10 w-3.5 -translate-x-1/2 cursor-ew-resize touch-none rounded-md border-2 border-card bg-primary shadow-[0_0_0_1px_var(--border)] after:absolute after:left-1/2 after:top-1/2 after:h-5 after:w-0.5 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

interface StripProps {
  stage: StageState;
  film: Film;
  /** Seconds one press of an arrow key moves. */
  step?: number;
  onStep?: (by: 1 | -1) => void;
  /** How fast it plays, for the times that are read out. */
  rate?: number;
  /** The marks of a part, with a handle on each. */
  part?: [number, number] | null;
  onPart?: (which: "start" | "end", t: number) => void;
  /** A stretch to outline: what the timeline below shows. */
  view?: [number, number] | null;
}

/** The whole video as a row of small pictures. Press or drag to move through it. */
export function Strip({ stage, film, step = 0.5, onStep, rate = 1, part, onPart, view }: StripProps) {
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef<"start" | "end" | "spot" | null>(null);
  const { duration, time } = stage;
  const pct = (t: number) => `${Math.max(0, Math.min(100, (t / duration) * 100))}%`;
  const move = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration;
    if (hold.current === "spot") stage.seek(t);
    else if (hold.current) onPart?.(hold.current, t);
  };
  const start = (what: "start" | "end" | "spot") => (e: PointerEvent) => {
    if (e.button) return;
    e.stopPropagation();
    stage.pause();
    hold.current = what;
    box.current!.setPointerCapture(e.pointerId);
    if (what === "spot") move(e);
  };
  const stop = () => (hold.current = null);
  const keys = (what: "start" | "end" | "spot") => (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === " " && what === "spot") {
      e.preventDefault();
      return stage.toggle();
    }
    const dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -2, End: 2 }[e.key];
    if (!dir) return;
    e.preventDefault();
    stage.pause();
    const now = what === "spot" ? time : part![what === "start" ? 0 : 1];
    const to = dir === -2 ? 0 : dir === 2 ? duration : now + dir * (what === "spot" ? step : 0.1);
    if (what !== "spot") onPart?.(what, to);
    else if (onStep && Math.abs(dir) === 1) onStep(dir as 1 | -1);
    else stage.seek(to);
  };
  const slider = (t: number) => ({ role: "slider", tabIndex: 0, "aria-valuemin": 0, "aria-valuemax": Number(duration.toFixed(1)), "aria-valuenow": Number(t.toFixed(1)), "aria-valuetext": clock(t / rate) }) as const;
  return (
    <div
      ref={box}
      aria-label="Position"
      {...slider(time)}
      onPointerDown={start("spot")}
      onPointerMove={(e) => hold.current && move(e)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={keys("spot")}
      className="relative h-14 w-full cursor-pointer touch-none select-none rounded-lg bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Filmstrip film={film} className="rounded-lg" />
      {part && (
        <>
          <span className="absolute inset-y-0 left-0 rounded-l-lg bg-card/75" style={{ width: pct(part[0]) }} />
          <span className="absolute inset-y-0 right-0 rounded-r-lg bg-card/75" style={{ left: pct(part[1]) }} />
        </>
      )}
      {view && <span className="absolute inset-y-0 rounded-md border-2 border-foreground/80 shadow-[0_0_0_1px_var(--card)]" style={{ left: pct(view[0]), right: `calc(100% - ${pct(view[1])})` }} />}
      <span className="pointer-events-none absolute -inset-y-1 z-20 w-[3px] -translate-x-1/2 rounded-full bg-cta shadow-[0_0_0_1.5px_var(--card)]" style={{ left: pct(time) }} />
      {part &&
        (["start", "end"] as const).map((k, i) => (
          <span key={k} aria-label={k === "start" ? "Start" : "End"} {...slider(part[i])} onPointerDown={start(k)} onKeyDown={keys(k)} className={HANDLE} style={{ left: pct(part[i]) }} />
        ))}
    </div>
  );
}

/** Play, the time, and whatever else belongs in the row. */
export function PlayBar({ stage, rate = 1, children }: { stage: StageState; rate?: number; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <PlayToggle stage={stage} />
      <p className="font-mono text-[13px] tabular-nums">
        {clock(stage.time / rate)} <span className="text-muted-foreground">/ {clock(stage.duration / rate)}</span>
      </p>
      {children}
    </div>
  );
}
export function PlayToggle({ stage }: { stage: StageState }) {
  return (
    <Button variant="outline" onClick={stage.toggle} disabled={stage.broken}>
      {stage.playing ? <Pause /> : <Play />} {stage.playing ? "Pause" : "Play"}
    </Button>
  );
}

/* ---------------- The page around it ---------------- */

interface PageProps {
  media: OpenVideo;
  film: Film;
  onClose: () => void;
  job: ReturnType<typeof useJob>;
  /** The finished video, which takes the place of the preview. */
  result?: Blob | null;
  resultLength?: number;
  main: ReactNode;
  settings: ReactNode;
  action: ReactNode;
}

/** The file on top, the picture on the left, the settings on the right. */
export function VideoPage({ media, film, onClose, job, result, resultLength, main, settings, action }: PageProps) {
  return (
    <div className="flex flex-col gap-4">
      <ErrorNote text={job.error} />
      <section aria-label="Your video" className="motion-enter flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
        <FilmThumb film={film} className="h-10 w-[67px] shrink-0 rounded-lg bg-muted object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{media.file.name}</p>
          <p className="text-sm text-muted-foreground">
            {describeMedia(media)}
            {!media.info.audio && " · no sound"}
          </p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0" disabled={job.busy} onClick={onClose}>
          <RefreshCw /> Change video
        </Button>
      </section>
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Preview" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
          {result && <Player blob={result} duration={resultLength ?? media.info.duration} video label="Your new video" />}
          {/* Kept on the page while the result shows, so going back is instant and the spot isn't lost. */}
          <div className={result ? "hidden" : "flex flex-col gap-4"} inert={job.busy}>
            {main}
          </div>
        </section>
        <aside aria-label="Settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          {!result && (
            <fieldset disabled={job.busy} inert={job.busy} className={cn("contents", job.busy && "[&>*]:opacity-60")}>
              {settings}
            </fieldset>
          )}
          <div className="flex flex-col gap-3 border-t border-border p-5 first:border-t-0">{action}</div>
        </aside>
      </div>
    </div>
  );
}

interface SaveProps {
  job: ReturnType<typeof useJob>;
  result: Blob | null;
  icon: ReactNode;
  label: string;
  busy: string;
  /** The name of the finished file. */
  name: string;
  /** What to say about it, after its size. */
  note?: string;
  again: string;
  onRun: () => void;
  onAgain: () => void;
  /** Why it can't start yet. */
  why?: string | false;
}

/** The one orange button: start, then cancel, then download. */
export function SaveVideo({ job, result, icon, label, busy, name, note, again, onRun, onAgain, why }: SaveProps) {
  if (job.busy) return <JobBar progress={job.progress!} label={busy} onCancel={job.cancel} />;
  if (result)
    return (
      <>
        <Button size="lg" onClick={() => downloadBlob(result, name)}>
          <Download /> Download MP4
        </Button>
        <p role="status" className="text-center text-xs leading-relaxed text-muted-foreground">
          Your new video is {formatBytes(result.size)}. {note}
        </p>
        <Button variant="ghost" onClick={onAgain}>
          <Undo2 /> {again}
        </Button>
      </>
    );
  return (
    <>
      <Button size="lg" onClick={onRun} disabled={!!why}>
        {icon} {label}
      </Button>
      {why && <p className="text-center text-xs text-muted-foreground">{why}</p>}
    </>
  );
}

/** Draws the current picture into another canvas, whenever it changes. */
export function useMirror(stage: StageState, ref: RefObject<HTMLCanvasElement | null>, draw: (x: CanvasRenderingContext2D, f: Frame) => void) {
  const { frame, fresh, time } = stage;
  useEffect(() => {
    const x = ref.current?.getContext("2d");
    const f = frame();
    if (x && f) draw(x, f);
  }, [frame, fresh, time, draw, ref]);
}
