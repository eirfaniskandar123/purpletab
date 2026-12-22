/**
 * The media tools' engine, on top of Mediabunny (MPL-2.0) and the browser's own video and audio codecs.
 * It's a large import, so the screens load this file with `import()` when someone opens a file.
 * Files are read in pieces from disk. Only the result is held in memory.
 */
import {
  ALL_FORMATS,
  AudioSampleSink,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  CanvasSink,
  Conversion,
  ConversionCanceledError,
  type ConversionOptions,
  type DiscardedTrack,
  FlacOutputFormat,
  Input,
  MkvOutputFormat,
  Mp3OutputFormat,
  Mp4OutputFormat,
  OggOutputFormat,
  Output,
  type OutputFormat,
  Quality,
  WavOutputFormat,
  WebMOutputFormat,
} from "mediabunny";
import { createGif } from "@/lib/image/gif";
import { gifTimes, guessGifBytes, planVideo, retryBps, type VideoPlan } from "./plan";

/** An error whose message is ready to show. */
export class MediaError extends Error {}
/** The visitor pressed Cancel. */
export class MediaCancelled extends Error {}

export interface MediaInfo {
  duration: number;
  /** File ending a same-format copy should get. */
  ext: string;
  video: { width: number; height: number; fps: number; bps: number; codec: string; readable: boolean } | null;
  audio: { codec: string; channels: number; sampleRate: number; readable: boolean } | null;
}

export interface Job {
  onProgress?: (done: number) => void;
  signal?: AbortSignal;
}

const CODEC_NAMES: Record<string, string> = { avc: "H.264", hevc: "HEVC (H.265)", vp8: "VP8", vp9: "VP9", av1: "AV1", aac: "AAC", mp3: "MP3", opus: "Opus", vorbis: "Vorbis", flac: "FLAC", ac3: "AC-3", eac3: "E-AC-3" };
const codecName = (c: string | null) => (!c ? "an unknown format" : (CODEC_NAMES[c] ?? (c.startsWith("pcm") ? "WAV" : c.toUpperCase())));

const UPDATE = "Try the newest Chrome or Edge, or Safari 26 or later.";
const cantRead = (what: string, codec: string | null) => `This browser can't read the ${what} in this file, which is ${codecName(codec)}. ${UPDATE}`;

const openInput = (file: Blob) => new Input({ source: new BlobSource(file), formats: ALL_FORMATS });

/**
 * Many small videos don't say how their colours are stored. Players then take the old TV standard for them, but the
 * engine takes the HD one, and greens and reds come out a little off. This makes it read them the way players do.
 */
export async function matchPlayers(input: Input): Promise<void> {
  const track = await input.getPrimaryVideoTrack();
  const config = await track?.getDecoderConfig();
  if (!track || !config || config.colorSpace?.matrix || (config.codedHeight ?? Infinity) >= 720) return;
  const old = "smpte170m" as const;
  track.getDecoderConfig = async () => ({ ...config, colorSpace: { primaries: old, transfer: old, matrix: old, fullRange: config.colorSpace?.fullRange ?? false } });
}

/** Reads what's in a file without decoding it. */
export async function readMedia(file: Blob): Promise<MediaInfo> {
  const input = openInput(file);
  try {
    if (!(await input.canRead())) throw new MediaError("This isn't a video or audio file this tool can open. It reads MP4, MOV, WebM, MKV, MP3, M4A, WAV, OGG, Opus and FLAC.");
    const [v, a, format] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack(), input.getFormat()]);
    if (!v && !a) throw new MediaError("There's no video or sound in this file.");
    const start = await input.getFirstTimestamp();
    const duration = (await input.computeDuration()) - Math.max(0, start);
    if (!(duration > 0)) throw new MediaError("This file is empty, or it was cut short before it finished saving.");
    let video: MediaInfo["video"] = null;
    if (v) {
      const stats = await v.computePacketStats(120);
      video = {
        width: await v.getDisplayWidth(),
        height: await v.getDisplayHeight(),
        fps: Math.min(120, Math.max(1, Math.round(stats.averagePacketRate))),
        bps: Math.round((file.size * 8) / duration), // the first seconds can be much quieter than the rest, so the whole file counts
        codec: codecName(await v.getCodec()),
        readable: await v.canDecode(),
      };
    }
    const audio = a ? { codec: codecName(await a.getCodec()), channels: await a.getNumberOfChannels(), sampleRate: await a.getSampleRate(), readable: await a.canDecode() } : null;
    return { duration, ext: extFor(format.name, !!v), video, audio };
  } catch (e) {
    throw e instanceof MediaError ? e : new MediaError("This file can't be read. It may be damaged or cut short.");
  } finally {
    input.dispose();
  }
}

function extFor(format: string, video: boolean): string {
  const f = format.toLowerCase();
  if (f.includes("webm")) return video ? "webm" : "weba";
  if (f.includes("matroska")) return video ? "mkv" : "mka";
  if (f.includes("mp3")) return "mp3";
  if (f.includes("wav")) return "wav";
  if (f.includes("ogg")) return "ogg";
  if (f.includes("flac")) return "flac";
  return video ? "mp4" : "m4a"; // MP4, MOV, MPEG-TS and raw AAC all go into an MP4 file
}

function formatFor(ext: string): OutputFormat {
  switch (ext) {
    case "webm":
    case "weba":
      return new WebMOutputFormat();
    case "mkv":
    case "mka":
      return new MkvOutputFormat();
    case "mp3":
      return new Mp3OutputFormat();
    case "wav":
      return new WavOutputFormat();
    case "ogg":
      return new OggOutputFormat();
    case "flac":
      return new FlacOutputFormat();
    default:
      // The index goes at the front, so the file starts playing before it has fully loaded.
      return new Mp4OutputFormat({ fastStart: "in-memory" });
  }
}

export const MIME: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mkv: "video/x-matroska",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  weba: "audio/webm",
  mka: "audio/x-matroska",
  flac: "audio/flac",
};

const added = new Set<string>();

/** Browsers can't make MP3s, and some can't make AAC. Then a small encoder is loaded: LAME or FFmpeg's AAC (both LGPL). */
export async function ensureAudioEncoder(codec: "mp3" | "aac", o: { numberOfChannels: number; sampleRate: number; quality: Quality }) {
  if (added.has(codec) || (await canEncodeAudio(codec, o).catch(() => false))) return;
  if (codec === "mp3") (await import("@mediabunny/mp3-encoder")).registerMp3Encoder();
  else (await import("@mediabunny/aac-encoder")).registerAacEncoder();
  added.add(codec);
}

function explain(lost: DiscardedTrack[], need: "video" | "audio" | "either"): string | null {
  const t = lost.find((x) => x.reason !== "discarded_by_user" && (need === "either" || x.track.type === need));
  if (!t) return null;
  const what = t.track.type === "video" ? "picture" : "sound";
  if (t.reason === "no_encodable_target_codec") return `This browser can't save the ${what} in this format. ${UPDATE}`;
  if (t.reason === "cannot_copy") return `The ${what} in this file can't be copied as it is. Pick the exact cut instead.`;
  return cantRead(what, t.track.codec);
}

/** Runs one conversion with progress and cancel, and turns every failure into a sentence. */
export async function convert(file: Blob, ext: string, options: Omit<ConversionOptions, "input" | "output">, job: Job, must: "video" | "audio" | "either"): Promise<Blob> {
  const input = openInput(file);
  const target = new BufferTarget();
  try {
    await matchPlayers(input);
    // Phones write the place and the phone's model into videos, so a video's own tags are left behind. Songs keep their title and artist.
    const tags = (await input.getPrimaryVideoTrack()) ? {} : undefined;
    const c = await Conversion.init({ input, output: new Output({ format: formatFor(ext), target }), tracks: "primary", showWarnings: false, ...(tags && { tags }), ...options });
    // Losing a track without a word is worse than stopping: nobody wants a silent video they didn't ask for.
    const problem = explain(c.discardedTracks, must);
    if (problem || !c.isValid) throw new MediaError(problem ?? `This browser can't convert this file. ${UPDATE}`);
    c.onProgress = (p) => job.onProgress?.(p);
    const stop = () => void c.cancel();
    if (job.signal?.aborted) throw new MediaCancelled();
    job.signal?.addEventListener("abort", stop);
    try {
      await c.execute();
    } finally {
      job.signal?.removeEventListener("abort", stop);
    }
    if (!target.buffer) throw new Error("no output");
    return new Blob([target.buffer], { type: MIME[ext] });
  } catch (e) {
    if (e instanceof MediaError || e instanceof MediaCancelled) throw e;
    if (e instanceof ConversionCanceledError || job.signal?.aborted) throw new MediaCancelled();
    throw new MediaError("Something went wrong part of the way through. The file may be damaged, or your device may be low on memory.");
  } finally {
    input.dispose();
  }
}

/* ---------------- Audio ---------------- */

export type AudioFormat = "mp3" | "m4a" | "wav";

export interface AudioResult {
  blob: Blob;
  ext: AudioFormat;
  /** The sound was moved over as it is, with no loss. */
  copied: boolean;
}

/** Saves a file's sound as MP3, M4A or WAV. AAC sound going into an M4A is copied, not encoded again. */
export async function saveAudio(file: Blob, o: { format: AudioFormat; kbps: number }, job: Job = {}): Promise<AudioResult> {
  const input = openInput(file);
  let codec: string | null;
  let channels: number;
  let sampleRate: number;
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new MediaError("This file has no sound.");
    [codec, channels, sampleRate] = [await track.getCodec(), await track.getNumberOfChannels(), await track.getSampleRate()];
  } finally {
    input.dispose();
  }
  const copied = o.format === "m4a" && codec === "aac";
  if (copied) return { blob: await convert(file, "m4a", { video: { discard: true } }, job, "audio"), ext: "m4a", copied };
  const video = { discard: true };
  if (o.format === "wav") return { blob: await convert(file, "wav", { video, audio: { codec: "pcm-s16", forceTranscode: true } }, job, "audio"), ext: "wav", copied };
  const quality = new Quality({ bitrate: o.kbps * 1000 });
  const numberOfChannels = Math.min(2, channels);
  const name = o.format === "mp3" ? "mp3" : "aac";
  // Both formats top out at 48,000 samples a second in practice, which is all the ear needs.
  const rate = sampleRate === 44100 || sampleRate === 32000 ? sampleRate : 48000;
  await ensureAudioEncoder(name, { numberOfChannels, sampleRate: rate, quality });
  return { blob: await convert(file, o.format, { video, audio: { codec: name, quality, numberOfChannels, sampleRate: rate, forceTranscode: true } }, job, "audio"), ext: o.format, copied };
}

/** Loudness from 0 to 1 at `count` points, for drawing a waveform. */
export async function waveform(file: Blob, count: number, signal?: AbortSignal): Promise<number[]> {
  const input = openInput(file);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return [];
    const from = Math.max(0, await track.getFirstTimestamp());
    const length = (await input.computeDuration()) - from;
    const peaks = new Array<number>(count).fill(0);
    const sink = new AudioSampleSink(track);
    // Short files are read in full. For long ones, one slice per point is enough and takes seconds, not minutes.
    const source = length <= 180 ? sink.samples() : sink.samplesAtTimestamps(Array.from({ length: count }, (_, i) => from + ((i + 0.5) / count) * length));
    for await (const s of source) {
      if (!s) continue;
      const pcm = new Float32Array(s.allocationSize({ planeIndex: 0, format: "f32-planar" }) / 4);
      s.copyTo(pcm, { planeIndex: 0, format: "f32-planar" });
      const step = Math.max(1, Math.floor(pcm.length / 256));
      for (let i = 0; i < pcm.length; i += step) {
        const at = Math.min(count - 1, Math.max(0, Math.floor(((s.timestamp - from + i / s.sampleRate) / length) * count)));
        peaks[at] = Math.max(peaks[at], Math.abs(pcm[i]));
      }
      s.close();
      if (signal?.aborted) return [];
    }
    const top = Math.max(...peaks, 0.01);
    return peaks.map((p) => p / top);
  } catch {
    return []; // the waveform is a nicety: trimming works without it
  } finally {
    input.dispose();
  }
}

/* ---------------- Video ---------------- */

/** Evenly spaced small pictures from a video, drawn side by side on one canvas. */
export async function filmstrip(file: Blob, canvas: HTMLCanvasElement, count: number, signal?: AbortSignal): Promise<void> {
  const input = openInput(file);
  try {
    await matchPlayers(input);
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return;
    const from = Math.max(0, await track.getFirstTimestamp());
    const length = (await input.computeDuration()) - from;
    const w = canvas.width / count;
    const sink = new CanvasSink(track, { width: Math.round(w), height: canvas.height, fit: "cover", poolSize: 2 });
    const ctx = canvas.getContext("2d")!;
    let i = 0;
    for await (const f of sink.canvasesAtTimestamps(Array.from({ length: count }, (_, k) => from + ((k + 0.5) / count) * length))) {
      if (signal?.aborted) return;
      if (f) ctx.drawImage(f.canvas, Math.round(i * w), 0, Math.ceil(w), canvas.height);
      i++;
    }
  } catch {
    // Trimming works without the pictures.
  } finally {
    input.dispose();
  }
}

/**
 * Cuts a file. `exact` starts on the very frame asked for, which can mean encoding the picture again.
 * Otherwise nothing is encoded again, and the video starts at the key frame before the mark.
 */
export async function trimMedia(file: Blob, info: MediaInfo, o: { start: number; end: number; exact: boolean }, job: Job = {}): Promise<{ blob: Blob; ext: string }> {
  const input = openInput(file);
  const offset = await input.getFirstTimestamp().then((t) => Math.max(0, t)).finally(() => input.dispose());
  const trim = { start: offset + o.start, end: offset + o.end };
  // Sound is stored in slices of about 0.02 s, so a cut can land within one slice without encoding it again.
  const copy = o.exact ? { boundaryTolerance: 0.05 } : { mode: "forced" as const, shiftTolerance: Infinity };
  if (o.exact && info.audio) {
    const high = new Quality({ bitrate: 192_000 });
    const shape = { numberOfChannels: Math.min(2, info.audio.channels), sampleRate: info.audio.sampleRate, quality: high };
    if (info.ext === "mp3") await ensureAudioEncoder("mp3", shape);
    else if (info.ext === "mp4" || info.ext === "m4a") await ensureAudioEncoder("aac", shape);
  }
  // Asking for a quality means encoding, so the fast way must not name one.
  const best = o.exact ? { video: { quality: new Quality("high") }, audio: { quality: new Quality("high") } } : {};
  const blob = await convert(file, info.ext, { trim, copy, ...best }, job, "either");
  return { blob, ext: info.ext };
}

export interface CompressResult {
  blob: Blob;
  plan: VideoPlan;
  /** False when three tries couldn't get under the target. */
  fits: boolean;
}

/** Makes an MP4 under `targetBytes`. If a try comes out too large, it tries again with fewer bits. */
export async function compressVideo(file: Blob, info: MediaInfo, o: { targetBytes: number; maxSide?: number; mute: boolean }, job: Job = {}): Promise<CompressResult> {
  if (!info.video) throw new MediaError("This file has sound but no picture. Use Audio converter to make it smaller.");
  const audio = !!info.audio && !o.mute;
  const source = { ...info.video, sourceBps: info.video.bps, duration: info.duration, audio, maxSide: o.maxSide };
  let plan = planVideo({ ...source, targetBytes: o.targetBytes });
  if (!plan) throw new MediaError("The video is too long for this size. Pick a larger size, or trim the video first.");
  const sound = new Quality({ bitrate: plan.audioBps || 128_000 });
  const channels = Math.min(plan.audioBps < 64_000 ? 1 : 2, info.audio?.channels ?? 2);
  if (audio) await ensureAudioEncoder("aac", { numberOfChannels: channels, sampleRate: 48000, quality: sound });
  const run = (p: VideoPlan) =>
    convert(
      file,
      "mp4",
      {
        video: {
          codec: "avc",
          width: p.width,
          height: p.height,
          fit: "fill",
          frameRate: p.fps < info.video!.fps ? p.fps : undefined,
          quality: new Quality({ bitrate: p.videoBps, bitrateMode: "variable" }),
          forceTranscode: true,
        },
        audio: audio ? { codec: "aac", quality: sound, numberOfChannels: channels, sampleRate: 48000, forceTranscode: true } : { discard: true },
      },
      job,
      audio ? "either" : "video",
    );
  let blob = await run(plan);
  // Some encoders run over. Then it tries again with fewer bits, and the last time with a smaller picture as well.
  for (let left = 2; left && blob.size > o.targetBytes; left--) {
    const videoBps = retryBps(plan.videoBps, blob.size, o.targetBytes);
    const maxSide = left === 1 ? Math.min(plan.width, plan.height) * 0.7 : o.maxSide;
    const next: VideoPlan = { ...(planVideo({ ...source, maxSide, targetBytes: o.targetBytes, sourceBps: videoBps }) ?? plan), videoBps, audioBps: plan.audioBps };
    const again = await run(next);
    if (again.size < blob.size) [blob, plan] = [again, next];
  }
  return { blob, plan, fits: blob.size <= o.targetBytes };
}

export interface GifOptions {
  start: number;
  end: number;
  fps: number;
  width: number;
  loop: boolean;
}

/** Feeds frames from the video to a new GIF. With `sample`, only the first few frames are used. */
async function buildGif(file: Blob, o: GifOptions, job: Job, sample?: number) {
  const input = openInput(file);
  try {
    await matchPlayers(input);
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new MediaError("This file has no picture to make a GIF from.");
    if (!(await track.canDecode())) throw new MediaError(cantRead("picture", await track.getCodec()));
    const offset = Math.max(0, await track.getFirstTimestamp());
    const times = gifTimes(o.start, o.end, o.fps);
    const wanted = sample ? times.slice(0, sample) : times;
    const [dw, dh] = [await track.getDisplayWidth(), await track.getDisplayHeight()];
    const w = Math.min(o.width, dw);
    const h = Math.max(2, Math.round((w * dh) / dw));
    const sink = new CanvasSink(track, { width: w, height: h, fit: "fill", poolSize: 2 });
    const read = document.createElement("canvas");
    [read.width, read.height] = [w, h];
    const ctx = read.getContext("2d", { willReadFrequently: true })!;
    const gif = await createGif(w, h, { delay: 1000 / o.fps, loop: o.loop });
    let done = 0;
    let first = 0;
    for await (const f of sink.canvasesAtTimestamps(wanted.map((t) => offset + t))) {
      if (job.signal?.aborted) throw new MediaCancelled();
      if (f) ctx.drawImage(f.canvas, 0, 0);
      gif.add(ctx.getImageData(0, 0, w, h).data);
      if (!done++) first = gif.size();
      job.onProgress?.(done / wanted.length);
      await new Promise((r) => setTimeout(r, 0)); // lets the page draw the progress
    }
    return { gif, w, h, first, done, frames: times.length };
  } catch (e) {
    if (e instanceof MediaError || e instanceof MediaCancelled) throw e;
    throw new MediaError("The GIF couldn't be made. The video may be damaged, or your device may be low on memory.");
  } finally {
    input.dispose();
  }
}

export async function makeVideoGif(file: Blob, o: GifOptions, job: Job = {}): Promise<{ blob: Blob; width: number; height: number; frames: number }> {
  const { gif, w, h, done } = await buildGif(file, o, job);
  return { blob: gif.finish(), width: w, height: h, frames: done };
}

/** Roughly how large the GIF will be, worked out from its first second or so. */
export async function guessGif(file: Blob, o: GifOptions, signal?: AbortSignal): Promise<number> {
  const { gif, first, done, frames } = await buildGif(file, o, { signal }, 8);
  return guessGifBytes(first, gif.size() - first, done - 1, frames);
}

/* ---------------- Recorder ---------------- */

/**
 * Recordings come out of the browser without a length, so players can't show or skip through them.
 * Copying them into a fresh file adds it. Nothing is encoded again.
 */
export async function finishRecording(blob: Blob): Promise<{ blob: Blob; ext: string; duration: number }> {
  const info = await readMedia(blob);
  const fixed = await convert(blob, info.ext, { copy: { mode: "forced", shiftTolerance: Infinity } }, {}, "either");
  return { blob: fixed, ext: info.ext, duration: info.duration };
}

/**
 * Turns a recording into an MP4 that opens everywhere. The frame size stays the one it started with:
 * when a recorded window was resized partway, the new shape is fitted inside it.
 */
export async function recordingToMp4(blob: Blob, job: Job = {}): Promise<Blob> {
  const info = await readMedia(blob);
  if (!info.video) throw new MediaError("This recording has no picture.");
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  const quality = new Quality("high");
  if (info.audio) await ensureAudioEncoder("aac", { numberOfChannels: Math.min(2, info.audio.channels), sampleRate: 48000, quality });
  const video = { codec: "avc" as const, width: even(info.video.width), height: even(info.video.height), fit: "contain" as const, quality, forceTranscode: true };
  return convert(blob, "mp4", { video, audio: info.audio ? { codec: "aac", quality, numberOfChannels: Math.min(2, info.audio.channels), sampleRate: 48000 } : undefined }, job, info.audio ? "either" : "video");
}
