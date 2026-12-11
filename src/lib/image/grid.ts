export interface Tile {
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Tile shapes, as width ÷ height. Instagram's profile grid shows posts as 3:4, and carousels go up to 4:5. */
export const TILE_SHAPES = { any: null, square: 1, "4:5": 4 / 5, "3:4": 3 / 4 } as const;
export type TileShape = keyof typeof TILE_SHAPES;

/**
 * Cut a W × H image into cols × rows tiles. Edges are rounded so the tiles cover the area with no
 * gaps or overlaps. With a `ratio` (width ÷ height), the largest centred area where every tile has
 * that shape is used, and the edges outside it are cut off.
 */
export function gridTiles(W: number, H: number, cols: number, rows: number, ratio: number | null): { area: { x: number; y: number; w: number; h: number }; tiles: Tile[] } {
  let area = { x: 0, y: 0, w: W, h: H };
  if (ratio) {
    const th = Math.floor(Math.min(W / (cols * ratio), H / rows));
    const tw = Math.floor(th * ratio);
    const w = tw * cols;
    const h = th * rows;
    area = { x: Math.floor((W - w) / 2), y: Math.floor((H - h) / 2), w, h };
  }
  const xs = Array.from({ length: cols + 1 }, (_, i) => area.x + Math.round((i * area.w) / cols));
  const ys = Array.from({ length: rows + 1 }, (_, i) => area.y + Math.round((i * area.h) / rows));
  const tiles: Tile[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) tiles.push({ row: r + 1, col: c + 1, x: xs[c], y: ys[r], w: xs[c + 1] - xs[c], h: ys[r + 1] - ys[r] });
  return { area, tiles };
}

/**
 * The order to post tiles so a profile grid shows the picture the right way round. The newest
 * post appears first (top left), so the last tile goes up first. Returns the post number per tile.
 */
export function postOrder(count: number): number[] {
  return Array.from({ length: count }, (_, i) => count - i);
}
