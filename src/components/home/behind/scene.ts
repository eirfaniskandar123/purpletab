/** Where things are on the first screen, in CSS pixels. */
export interface Scene {
  w: number;
  h: number;
  /** Where the folders start. */
  top: number;
  /** A square of the picture, and a square of the page. The big one is always a few small ones wide, so they fit. */
  unit: number;
  size: number;
  dark: boolean;
  /** The middle of a folder, side by side or stacked. */
  at: (folder: number) => { x: number; y: number };
  colour: (folder: number) => RGB;
  /** The signs on the folders, for pictures made of them. */
  sign: (folder: number) => SVGElement | null;
  /** Asks for a new frame, for something that comes later. */
  wake: () => void;
}
export type RGB = [number, number, number];

/** One layer of the background. `draw` returns true while something still moves, so that nothing runs when all is still. */
export interface Painter {
  /** The part of the screen it draws on, as small as it can be. With `dot`, each dot of the canvas is that big on the page. */
  box: { x: number; y: number; w: number; h: number; dot?: number };
  open: (folder: number, now: number) => void;
  draw: (ctx: CanvasRenderingContext2D, now: number, calm: boolean) => boolean;
}

/** Squares in a picture, each way. */
export const ACROSS = 26;
/** The folder opens first, and the squares follow. */
export const AFTER = 70;

export const INK = { light: [15, 17, 21] as RGB, dark: [244, 245, 247] as RGB };
export const GROUND = { light: [244, 245, 247] as RGB, dark: [15, 17, 21] as RGB };
export const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
export const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as RGB;
export const css = (c: RGB, a = 1) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0} / ${a.toFixed(3)})`;
export const out = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
/** The same "random" number for the same cell each time. */
export const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
