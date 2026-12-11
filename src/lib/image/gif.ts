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
