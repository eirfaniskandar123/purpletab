import { describe, expect, it } from "vitest";
import { gridTiles, postOrder } from "./grid";

describe("grid splitter", () => {
  it("covers the image with no gaps, even when it doesn't divide evenly", () => {
    const { tiles } = gridTiles(1000, 500, 3, 2, null);
    expect(tiles).toHaveLength(6);
    expect(tiles.filter((t) => t.row === 1).reduce((s, t) => s + t.w, 0)).toBe(1000);
    expect(tiles.filter((t) => t.col === 1).reduce((s, t) => s + t.h, 0)).toBe(500);
    expect(tiles[1].x).toBe(tiles[0].x + tiles[0].w);
    expect(tiles.map((t) => `${t.row}-${t.col}`).slice(0, 4)).toEqual(["1-1", "1-2", "1-3", "2-1"]);
  });

  it("makes square tiles from the middle of the image", () => {
    const { area, tiles } = gridTiles(1200, 900, 3, 3, 1);
    expect(area).toEqual({ x: 150, y: 0, w: 900, h: 900 });
    for (const t of tiles) expect([t.w, t.h]).toEqual([300, 300]);
  });

  it("makes 3:4 tiles for a profile grid and 4:5 for a carousel", () => {
    for (const t of gridTiles(1200, 900, 3, 3, 3 / 4).tiles) expect([t.w, t.h]).toEqual([225, 300]);
    const wide = gridTiles(3000, 1000, 3, 1, 4 / 5);
    for (const t of wide.tiles) expect([t.w, t.h]).toEqual([800, 1000]);
    expect(wide.area.x).toBe(300);
  });

  it("posts the last tile first", () => {
    expect(postOrder(3)).toEqual([3, 2, 1]);
  });
});
