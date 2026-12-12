/** GIFs from still images, encoded in the browser with gifenc (MIT). */

/** Largest frame side for each size choice. GIFs grow fast, so these stay modest. */
export const GIF_SIDES = { small: 320, medium: 480, large: 720 } as const;
export type GifSize = keyof typeof GIF_SIDES;

export const MAX_FRAMES = 50;

/** Frame size: the first image's shape, scaled so its longer side is `side`. */
export function gifFrameSize(w: number, h: number, side: number): { w: number; h: number } {
  const k = side / Math.max(w, h);
  return { w: Math.max(2, Math.round(w * k)), h: Math.max(2, Math.round(h * k)) };
}

/**
 * Encode RGBA frames as one GIF. Each frame gets its own 256-colour palette, which keeps photos
 * from banding. `delay` is in milliseconds. Yields to the page between frames so progress shows.
 */
export async function encodeGif(
  frames: Uint8ClampedArray[],
  w: number,
  h: number,
  opts: { delay: number; loop: boolean },
  onProgress?: (done: number) => void,
): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const gif = GIFEncoder();
  for (let i = 0; i < frames.length; i++) {
    const palette = quantize(frames[i], 256);
    const index = applyPalette(frames[i], palette);
    // repeat: 0 loops for ever, -1 plays once. Only the first frame carries it.
    gif.writeFrame(index, w, h, { palette, delay: opts.delay, ...(i === 0 ? { repeat: opts.loop ? 0 : -1 } : {}) });
    onProgress?.(i + 1);
    await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
}

/** How far a colour channel may drift before a pixel counts as changed. Hides compression noise in videos. */
const SAME = 6;
/** Pixels looked at when choosing a frame's colours. More than this takes longer and looks the same. */
const PALETTE_SAMPLE = 40_000;

/** Every nth pixel, so choosing colours takes the same time for any frame size. */
function thin(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const pixels = rgba.length / 4;
  const step = Math.ceil(pixels / PALETTE_SAMPLE);
  if (step < 2) return rgba;
  const out = new Uint32Array(Math.ceil(pixels / step));
  const all = new Uint32Array(rgba.buffer, rgba.byteOffset, pixels);
  for (let i = 0, p = 0; p < pixels; i++, p += step) out[i] = all[p];
  return new Uint8ClampedArray(out.buffer);
}

/**
 * A GIF built one frame at a time, for videos. After the first frame it stores only the pixels that
 * changed, so a still background costs almost nothing. Those pixels also get all the colours to themselves.
 */
export async function createGif(w: number, h: number, opts: { delay: number; loop: boolean }) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const gif = GIFEncoder();
  let shown: Uint8ClampedArray | null = null; // the pixels on screen so far, in their original colours
  return {
    add(frame: Uint8ClampedArray) {
      if (!shown) {
        shown = frame.slice();
        const palette = quantize(thin(frame), 256);
        gif.writeFrame(applyPalette(frame, palette), w, h, { palette, delay: opts.delay, repeat: opts.loop ? 0 : -1 });
        return;
      }
      const where = new Uint32Array(w * h);
      const changed = new Uint8ClampedArray(w * h * 4);
      let n = 0;
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        if (Math.abs(frame[i] - shown[i]) <= SAME && Math.abs(frame[i + 1] - shown[i + 1]) <= SAME && Math.abs(frame[i + 2] - shown[i + 2]) <= SAME) continue;
        for (let c = 0; c < 4; c++) changed[n * 4 + c] = shown[i + c] = frame[i + c];
        where[n++] = p;
      }
      const pixels = changed.slice(0, Math.max(1, n) * 4); // gifenc reads the whole buffer, so it has to be the exact length
      const palette = quantize(thin(pixels), 255);
      const colours = applyPalette(pixels, palette);
      const clear = palette.length;
      const index = new Uint8Array(w * h).fill(clear);
      for (let k = 0; k < n; k++) index[where[k]] = colours[k];
      gif.writeFrame(index, w, h, { palette: [...palette, [0, 0, 0]], delay: opts.delay, transparent: true, transparentIndex: clear, dispose: 1 });
    },
    /** Bytes so far. */
    size: () => gif.bytes().length,
    finish(): Blob {
      gif.finish();
      return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
    },
  };
}
