/** The video editing jobs: single frames, speed, drawing on every picture, and new shapes. Loaded with `import()`, like the engine. */
import { ALL_FORMATS, AudioSample, BlobSource, CanvasSink, Input, Quality, type VideoSample } from "mediabunny";
import { drawShape, type Frame, SHAPES, type ShapeSpec, type Size } from "./draw";
import { convert, ensureAudioEncoder, type Job, matchPlayers, MediaError, type MediaInfo } from "./engine";
import { even, keepBps } from "./plan";
import { type Planes, type SpeedChanger, Stretcher, Varispeed } from "./stretch";

/* ---------------- Frames ---------------- */

export interface Shot {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  /** When this frame starts, in seconds from the start of the video. */
  time: number;
}

/** Reads the exact frames of a video. Close it when the file is closed. */
export async function openFrames(file: Blob) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  await matchPlayers(input);
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) {
    input.dispose();
    throw new MediaError("This browser can't read the picture in this video.");
  }
  const offset = Math.max(0, await input.getFirstTimestamp());
  const first = await track.getFirstTimestamp();
  const sink = new CanvasSink(track, { poolSize: 0 });
  const shot = (f: { canvas: Shot["canvas"]; timestamp: number } | null): Shot | null => f && { canvas: f.canvas, time: Math.max(0, f.timestamp - offset) };
  // Times are nudged by a hair, so rounding can't land on the frame before.
  const at = async (t: number) => shot(await sink.getCanvas(Math.max(first, offset + t + 1e-5)));
  return {
    at,
    /** The frame after the one that starts at `time`. Goes by the video's own frames, which aren't always evenly spaced. */
    async next(time: number): Promise<Shot | null> {
      for await (const f of sink.canvases(offset + time)) if (f.timestamp - offset > time + 1e-4) return shot(f);
      return null;
    },
    async before(time: number): Promise<Shot | null> {
      return offset + time - 1e-4 < first ? null : at(time - 2e-4);
    },
    close: () => input.dispose(),
  };
}
export type Frames = Awaited<ReturnType<typeof openFrames>>;

/* ---------------- Speed ---------------- */

export type SoundChoice = "natural" | "pitch" | "none";
/** More pictures than this a second only make the file larger. */
const FASTEST = 60;

/** Sound in pieces, sped up or slowed down, with the right time on every piece. */
function soundSpeed(speed: number, keepPitch: boolean, end: number) {
  let changer: SpeedChanger | null = null;
  let from = 0; // where this stretch of sound starts in the new video
  let given = 0;
  let due = 0; // where the next piece should start in the old one
  const wrap = (planes: Planes, rate: number): AudioSample[] => {
    const n = planes[0].length;
    if (!n) return [];
    const data = new Float32Array(n * planes.length);
    planes.forEach((p, c) => data.set(p, c * n));
    const sample = new AudioSample({ data, format: "f32-planar", numberOfChannels: planes.length, sampleRate: rate, timestamp: from + given / rate });
    given += n;
    return [sample];
  };
  return (s: AudioSample): AudioSample[] => {
    const rate = s.sampleRate;
    const out: AudioSample[] = [];
    // A gap in the sound stays a gap, or everything after it would play too early.
    if (changer && Math.abs(s.timestamp - due) > 0.05) {
      out.push(...wrap(changer.flush(), rate));
      changer = null;
    }
    if (!changer) {
      changer = keepPitch ? new Stretcher(s.numberOfChannels, rate, speed) : new Varispeed(s.numberOfChannels, rate, speed);
      [from, given] = [s.timestamp / speed, 0];
    }
    due = s.timestamp + s.duration;
    const planes = Array.from({ length: s.numberOfChannels }, (_, planeIndex) => {
      const p = new Float32Array(s.numberOfFrames);
      s.copyTo(p, { planeIndex, format: "f32-planar" });
      return p;
    });
    out.push(...wrap(changer.push(planes), rate));
    if (due >= end - 0.002) {
      out.push(...wrap(changer.flush(), rate));
      changer = null;
    }
    return out;
  };
}

/** Where the sound ends, counted from the start of the video. */
async function soundEnd(file: Blob): Promise<number> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    return track ? (await track.computeDuration()) - Math.max(0, await input.getFirstTimestamp()) : 0;
  } finally {
    input.dispose();
  }
}

export async function changeSpeed(file: Blob, info: MediaInfo, o: { speed: number; sound: SoundChoice }, job: Job = {}): Promise<Blob> {
  const v = pictureOf(info);
  const { speed } = o;
  const [width, height] = [even(v.width), even(v.height)];
  const fps = Math.min(FASTEST, v.fps * speed);
  let audio: NonNullable<Parameters<typeof convert>[2]["audio"]> = { discard: true };
  const sound = !!info.audio && o.sound !== "none";
  if (sound) {
    const numberOfChannels = Math.min(2, info.audio!.channels);
    const quality = new Quality({ bitrate: 192_000 });
    await ensureAudioEncoder("aac", { numberOfChannels, sampleRate: 48000, quality });
    audio = { codec: "aac", quality, numberOfChannels, sampleRate: 48000, forceTranscode: true, process: soundSpeed(speed, o.sound === "natural", await soundEnd(file)) };
  }
  return convert(
    file,
    "mp4",
    {
      video: {
        codec: "avc",
        width,
        height,
        fit: "fill",
        // Frames are thinned out before they get their new times, so this counts pictures a second in the old time.
        frameRate: v.fps * speed > FASTEST + 1 ? FASTEST / speed : undefined,
        quality: new Quality({ bitrate: keepBps({ width, height, fps, source: { ...v, bps: v.bps * speed, fps: v.fps * speed } }), bitrateMode: "variable" }),
        forceTranscode: true,
        process: (s: VideoSample) => {
          s.setTimestamp(s.timestamp / speed);
          s.setDuration(s.duration / speed);
          return s;
        },
      },
      audio,
    },
    job,
    sound ? "either" : "video",
  );
}

/* ---------------- Drawing on every picture ---------------- */

function pictureOf(info: MediaInfo) {
  if (!info.video) throw new MediaError("This file has sound but no picture. This tool needs a video.");
  return info.video;
}

/** AAC sound is moved over as it is. Anything else becomes AAC, which plays everywhere in an MP4. */
async function sameSound(info: MediaInfo) {
  if (!info.audio || info.audio.codec === "AAC") return undefined;
  const numberOfChannels = Math.min(2, info.audio.channels);
  const quality = new Quality({ bitrate: 192_000 });
  await ensureAudioEncoder("aac", { numberOfChannels, sampleRate: 48000, quality });
  return { codec: "aac" as const, quality, numberOfChannels, sampleRate: 48000 };
}

const frameOf = (s: VideoSample): Frame => ({ w: s.displayWidth, h: s.displayHeight, draw: (x, a, b) => s.draw(x, a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h) });

/** Saves the video again with `paint` run on every picture. `t` is the time in seconds. */
async function redraw(file: Blob, info: MediaInfo, size: Size, bitrate: number, paint: (x: CanvasRenderingContext2D, frame: Frame, t: number) => void, job: Job): Promise<Blob> {
  const audio = await sameSound(info);
  const c = document.createElement("canvas");
  [c.width, c.height] = [size.w, size.h];
  const x = c.getContext("2d", { alpha: false })!;
  const process = (s: VideoSample) => {
    paint(x, frameOf(s), s.timestamp);
    return c;
  };
  return convert(
    file,
    "mp4",
    { video: { codec: "avc", quality: new Quality({ bitrate, bitrateMode: "variable" }), forceTranscode: true, process, processedWidth: size.w, processedHeight: size.h }, ...(audio && { audio }) },
    job,
    info.audio ? "either" : "video",
  );
}

/** Puts something on top of the picture and leaves the rest as it is. */
export function drawOnVideo(file: Blob, info: MediaInfo, over: (x: CanvasRenderingContext2D, size: Size, t: number) => void, job: Job = {}): Promise<Blob> {
  const v = pictureOf(info);
  const size = { w: even(v.width), h: even(v.height) };
  const paint = (x: CanvasRenderingContext2D, f: Frame, t: number) => {
    f.draw(x, { x: 0, y: 0, w: f.w, h: f.h }, { x: 0, y: 0, ...size });
    over(x, size, t);
  };
  return redraw(file, info, size, keepBps({ width: size.w, height: size.h, fps: v.fps, source: v }), paint, job);
}

export function reshapeVideo(file: Blob, info: MediaInfo, spec: ShapeSpec, scale: number, job: Job = {}): Promise<Blob> {
  const v = pictureOf(info);
  const [w, h] = SHAPES[spec.shape].map((n) => even(n * scale));
  // The new picture holds other pixels than the old one, so the old bitrate says little. This is enough for any of them.
  return redraw(file, info, { w, h }, keepBps({ width: w, height: h, fps: v.fps }), (x, f) => drawShape(x, { w, h }, f, spec), job);
}
