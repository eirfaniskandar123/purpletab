/**
 * Fixes for a dull or soft photo, as plain pixel maths on RGBA data, so the preview, the worker and the tests all get
 * the same result.
 */

/** What Adjust quality does on top of brightness and contrast. */
export interface Enhance {
  /** Stretch the light so the darkest bit is near black and the brightest near white. */
  auto: boolean;
  /** 0 to 100. */
  sharpen: number;
}

const luma = (d: Uint8ClampedArray, i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

/**
 * The levels to stretch: the brightness that the darkest 0.5% and the brightest 0.5% of pixels pass, so a few specks
 * don't stop the stretch. Transparent pixels don't count.
 */
export function levels(d: Uint8ClampedArray): { low: number; high: number } {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    hist[Math.round(luma(d, i))]++;
    n++;
  }
  if (!n) return { low: 0, high: 255 };
  const cut = n * 0.005;
  let low = 0;
  for (let seen = 0; low < 255 && (seen += hist[low]) <= cut; ) low++;
  let high = 255;
  for (let seen = 0; high > 0 && (seen += hist[high]) <= cut; ) high--;
  return { low, high };
}

/**
 * Stretches the light of the whole picture the same way on every channel, so colours keep their balance. A picture that
 * already uses the full range, or is one flat colour, is left alone. The stretch is capped, so a dark night stays night.
 * Pass levels measured on the whole picture to stretch a part of it the same way (the preview does).
 */
export function autoLevels(d: Uint8ClampedArray, lv = levels(d)): void {
  const { low, high } = lv;
  const span = high - low;
  if (span < 24 || (low <= 2 && high >= 253)) return;
  const gain = Math.min(255 / span, 2.5);
  const mid = (low + high) / 2;
  for (let i = 0; i < d.length; i += 4) {
    for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] - mid) * gain + 127.5;
  }
}

/**
 * Sharpens with an unsharp mask: each pixel moves away from the blur of its neighbours. Tiny differences (noise and
 * grain) are left alone, so skies don't turn grainy.
 */
export function sharpen(d: Uint8ClampedArray, w: number, h: number, amount: number): void {
  if (amount <= 0 || w < 3 || h < 3) return;
  const k = (amount / 100) * 1.6;
  const threshold = 3;
  const src = new Uint8ClampedArray(d);
  // A soft 3 × 3 blur ([1 2 1] each way), read from the copy.
  const at = (x: number, y: number, c: number) => src[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4 + c];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const blur =
          (at(x - 1, y - 1, c) + 2 * at(x, y - 1, c) + at(x + 1, y - 1, c) + 2 * at(x - 1, y, c) + 4 * src[i + c] + 2 * at(x + 1, y, c) + at(x - 1, y + 1, c) + 2 * at(x, y + 1, c) + at(x + 1, y + 1, c)) /
          16;
        const diff = src[i + c] - blur;
        if (Math.abs(diff) > threshold) d[i + c] = src[i + c] + diff * k;
      }
    }
  }
}

export function isNoEnhance(e: Enhance | null | undefined): boolean {
  return !e || (!e.auto && !e.sharpen);
}

/** Changes the pixels in place: the light first, then sharpening. */
export function applyEnhance(d: Uint8ClampedArray, w: number, h: number, e: Enhance): void {
  if (e.auto) autoLevels(d);
  if (e.sharpen) sharpen(d, w, h, e.sharpen);
}
