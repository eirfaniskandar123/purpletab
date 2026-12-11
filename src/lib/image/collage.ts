export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where to draw an iw × ih picture in a box: "fill" crops to cover it, "fit" shows all of it. */
export function placeIn(iw: number, ih: number, box: Rect, mode: "fill" | "fit"): Rect {
  const k = mode === "fill" ? Math.max(box.w / iw, box.h / ih) : Math.min(box.w / iw, box.h / ih);
  const w = iw * k;
  const h = ih * k;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/** A collage layout: cells in a 1 × 1 square, as [x, y, w, h]. */
export interface Layout {
  id: string;
  name: string;
  cells: [number, number, number, number][];
}

const third = 1 / 3;

export const LAYOUTS: Layout[] = [
  { id: "2-cols", name: "2 side by side", cells: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] },
  { id: "2-rows", name: "2 stacked", cells: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] },
  { id: "3-left", name: "1 big and 2 small", cells: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
  { id: "3-top", name: "1 wide and 2 below", cells: [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
  { id: "3-cols", name: "3 side by side", cells: [[0, 0, third, 1], [third, 0, third, 1], [2 * third, 0, third, 1]] },
  { id: "4-grid", name: "2 × 2", cells: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
  { id: "4-left", name: "1 big and 3 small", cells: [[0, 0, 2 * third, 1], [2 * third, 0, third, third], [2 * third, third, third, third], [2 * third, 2 * third, third, third]] },
  { id: "5-mix", name: "2 above, 3 below", cells: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, third, 0.5], [third, 0.5, third, 0.5], [2 * third, 0.5, third, 0.5]] },
  { id: "6-grid", name: "3 × 2", cells: [0, 1].flatMap((r) => [0, 1, 2].map((c) => [c * third, r * 0.5, third, 0.5] as [number, number, number, number])) },
  { id: "9-grid", name: "3 × 3", cells: [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => [c * third, r * third, third, third] as [number, number, number, number])) },
];

/** The first layout made for this many photos (or the closest bigger one). */
export function layoutFor(count: number): Layout {
  return LAYOUTS.find((l) => l.cells.length === count) ?? LAYOUTS.find((l) => l.cells.length >= count) ?? LAYOUTS[LAYOUTS.length - 1];
}

/** Cells in pixels on a W × H canvas, with `gap` pixels between cells and round the edge. */
export function cellRects(layout: Layout, W: number, H: number, gap: number): Rect[] {
  const px = (u: number) => gap + u * (W - gap);
  const py = (u: number) => gap + u * (H - gap);
  return layout.cells.map(([x, y, w, h]) => {
    const x0 = Math.round(px(x));
    const y0 = Math.round(py(y));
    return { x: x0, y: y0, w: Math.round(px(x + w) - gap) - x0, h: Math.round(py(y + h) - gap) - y0 };
  });
}
