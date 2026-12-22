/** The sums behind the media tools. Plain numbers in and out, so they can be tested without a browser. */

/** The largest file the media tools take. Results are held in memory, so this can't be unlimited. */
export const MEDIA_MAX = 2 * 1024 * 1024 * 1024;
/** File endings the media tools take. */
export const VIDEO_TYPES = [".mp4", ".mov", ".m4v", ".webm", ".mkv", ".ts", ".3gp"];
export const AUDIO_TYPES = [".mp3", ".m4a", ".wav", ".ogg", ".oga", ".opus", ".flac", ".aac", ".weba", ".mka"];
/** One megabyte as apps count it for their limits. The smaller meaning, so results are safe under both. */
export const MB = 1_000_000;

/** 65.34 → "1:05.3", 3723 → "1:02:03.0". */
export function clock(seconds: number, decimals: 0 | 1 | 2 = 1): string {
  const unit = 10 ** decimals;
  const t = Math.round(Math.max(0, seconds) * unit); // whole tenths, so 59.96 becomes 1:00.0 and not 0:60.0
  const h = Math.floor(t / (3600 * unit));
  const m = Math.floor(t / (60 * unit)) % 60;
  const s = (t % (60 * unit)) / unit;
  const sec = s.toFixed(decimals).padStart(decimals ? decimals + 3 : 2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Reads "65.3", "1:05.3" or "1:02:03". Returns null for anything else. */
export function readClock(text: string): number | null {
  const parts = text.trim().replace(",", ".").split(":");
  if (!parts.length || parts.length > 3) return null;
  if (!parts.every((p, i) => (i === parts.length - 1 ? /^\d+(\.\d*)?$/ : /^\d+$/).test(p))) return null;
  return parts.reduce((total, p) => total * 60 + Number(p), 0);
}

/**
 * Keeps a selection inside the file, at least `min` and at most `max` seconds long.
 * `moved` is the end that stays where it was put. The other one follows it.
 */
export function clampRange(start: number, end: number, duration: number, moved: "start" | "end" = "start", { min = 0.1, max = Infinity } = {}): [number, number] {
  const gap = Math.min(min, duration);
  if (moved === "start") {
    const s = Math.min(Math.max(0, start), duration - gap);
    return [s, Math.min(duration, s + max, Math.max(end, s + gap))];
  }
  const e = Math.max(Math.min(duration, end), gap);
  return [Math.max(0, e - max, Math.min(start, e - gap)), e];
}

/* ---------------- Compress video ---------------- */

export interface VideoPlan {
  width: number;
  height: number;
  fps: number;
  videoBps: number;
  audioBps: number;
}

const SIDES = [2160, 1440, 1080, 720, 540, 480, 360, 240, 180];
/** Bits per pixel H.264 needs to look decent, and the least that's still worth watching. */
const GOOD_BPP = 0.05;
const LEAST_BPP = 0.02;
export const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Frame size with the shorter side at `side`, never larger than the original. Sides are even, as H.264 needs. */
export function fitSide(w: number, h: number, side: number): { width: number; height: number } {
  const k = Math.min(1, side / Math.min(w, h));
  return { width: even(w * k), height: even(h * k) };
}

/**
 * Splits the target size between picture and sound, then picks the largest picture those bits can fill.
 * Returns null when even the smallest picture would be a blur.
 */
export function planVideo(o: { targetBytes: number; duration: number; width: number; height: number; fps: number; audio: boolean; sourceBps?: number; maxSide?: number }): VideoPlan | null {
  // 4% is left for the file's own index and for encoders that run a little over.
  const total = (o.targetBytes * 8 * 0.96) / Math.max(0.1, o.duration);
  const audioBps = !o.audio ? 0 : total > 1_500_000 ? 128_000 : total > 500_000 ? 96_000 : total > 200_000 ? 64_000 : 32_000;
  // More bits than the original has can't make it look better.
  const videoBps = Math.floor(Math.min(total - audioBps, o.sourceBps ?? Infinity, 20_000_000));
  if (videoBps <= 0) return null;
  const top = Math.min(o.maxSide ?? Infinity, Math.min(o.width, o.height));
  const sides = [top, ...SIDES.filter((s) => s < top)];
  let last: VideoPlan | null = null;
  for (const side of sides) {
    const size = fitSide(o.width, o.height, side);
    // Drop 60 frames a second to 30 before giving up picture size.
    for (const fps of o.fps > 31 ? [o.fps, 30] : [o.fps]) {
      const bpp = videoBps / (size.width * size.height * fps);
      last = { ...size, fps, videoBps, audioBps };
      if (bpp >= GOOD_BPP) return last;
    }
  }
  return last && videoBps / (last.width * last.height * last.fps) >= LEAST_BPP ? last : null;
}

/** The bitrate for another try after a result came out too large. */
export const retryBps = (videoBps: number, got: number, target: number) => Math.floor(videoBps * (target / got) * 0.93);

/** Bits per pixel that look as good as the original, and the least a new copy should get. */
const KEEP_BPP = 0.11;
const FLOOR_BPP = 0.03;

/**
 * The bitrate for saving a video again without a visible loss. A file that was small to begin with stays fairly small:
 * a screen recording doesn't need the bits of a film.
 */
export function keepBps({ width, height, fps, source }: { width: number; height: number; fps: number; source?: { width: number; height: number; fps: number; bps: number } }): number {
  const pixels = width * height * Math.max(1, fps);
  const good = pixels * KEEP_BPP;
  if (!source) return Math.round(Math.max(400_000, good));
  const had = source.bps * (pixels / Math.max(1, source.width * source.height * source.fps));
  return Math.round(Math.max(400_000, Math.min(good * 1.6, Math.max(pixels * FLOOR_BPP, had * 1.4))));
}

/* ---------------- Video to GIF ---------------- */

/** GIF frame times are in hundredths of a second, so only some speeds are exact. */
export const GIF_FPS = { low: 5, normal: 10, smooth: 20 } as const;
export type GifSpeed = keyof typeof GIF_FPS;
export const GIF_MAX_FRAMES = 300;

export const gifMaxSeconds = (fps: number) => GIF_MAX_FRAMES / fps;

/** The moments to take frames from, starting at `start`. */
export function gifTimes(start: number, end: number, fps: number): number[] {
  const n = Math.min(GIF_MAX_FRAMES, Math.max(1, Math.round((end - start) * fps)));
  return Array.from({ length: n }, (_, i) => start + i / fps);
}

/** Expected size of the whole GIF from a short run of it. The first frame is full size and later ones hold only changes. */
export function guessGifBytes(firstFrame: number, rest: number, restFrames: number, frames: number): number {
  return Math.round(firstFrame + (restFrames ? (rest / restFrames) * (frames - 1) : 0));
}

/* ---------------- Names ---------------- */

export const stem = (name: string) => name.replace(/\.[^.]+$/, "") || "media";
