import type { Enhance } from "./enhance";
import type { PhotoFilter } from "./filters";

export type OutMime = "image/jpeg" | "image/png" | "image/webp";

export type MarkPosition = "tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br" | "tile";

/** A text or logo mark drawn on top of the finished image. */
export interface Watermark {
  kind: "text" | "logo";
  text: string;
  color: string;
  /** 0–1 */
  opacity: number;
  /** Width of one mark as a fraction of the image width. */
  size: number;
  position: MarkPosition;
  /** Degrees, used by the repeating pattern. */
  angle: number;
  logo?: Blob | null;
}

/** Cut the corners away after cropping. The outside becomes transparent, so a JPG is saved as PNG. */
export type CropShape = "circle" | "rounded";

/** A frame around the picture. Sizes are shares of the picture's shorter side, so a batch of different sizes matches. */
export interface Border {
  /** 0 to 0.25. */
  width: number;
  color: string;
  /** How round the photo's corners are: 0 to 0.5 of the photo's shorter side. The frame's outer corners follow, and outside them is transparent. */
  radius: number;
  /** Pad the picture out to a square, instead of an even frame. */
  square: boolean;
}

/** One recipe that covers every standard image tool. Steps run in this order: crop, resize, rotate/flip, auto light, filter, sharpen, border, shape, watermark, encode. */
export interface ImageJob {
  /** Crop to an aspect ratio (width / height). Anchor 0–1 picks which part is kept (0.5 = centre). */
  crop?: { ratio: number; anchorX: number; anchorY: number } | null;
  /** Resize the (cropped, rotated) result. Width/height in px, or a percentage. */
  resize?: {
    width?: number | null;
    height?: number | null;
    percent?: number | null;
    keepRatio: boolean;
    allowUpscale: boolean;
  } | null;
  rotate?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  flipV?: boolean;
  format: OutMime | "same";
  /** 0–1, for JPG and WebP. */
  quality: number;
  /** Try to keep each file under this size (lossy formats lower their quality; PNG reduces colours). */
  targetKB?: number | null;
  /** Fill colour behind the image. JPG always gets one (white if not set). */
  background?: string | null;
  /** PNG palette size: 0 or undefined = lossless canvas PNG, 2–256 = quantised (smaller). */
  pngColors?: number;
  watermark?: Watermark | null;
  shape?: CropShape | null;
  filter?: PhotoFilter | null;
  enhance?: Enhance | null;
  border?: Border | null;
}

export interface JobResult {
  blob: Blob;
  width: number;
  height: number;
  mime: string;
  qualityUsed?: number;
  /** The browser couldn't encode the requested format (e.g. WebP in Safari) and PNG was used. */
  fellBack?: boolean;
  /** A target size was set and this file is still over it. */
  overBudget?: boolean;
}
