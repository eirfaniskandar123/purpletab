/** Text from a picture on the browser's side: opening pictures and pages, and running the two models over them. */
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { openForRender, renderPage } from "@/lib/pdf/render";
import { type Box, boxesFrom, dropRepeats, findSize, type Letter, layOut, type Line, looksRead, onItsSide, standUp, STRIP, wordsOf } from "./ocr";
import type { Pool } from "./pool";
import { canvasOf, drop } from "./upscale-draw";

/** The longest side that's read. Larger photos are made smaller first, which doesn't lose letters people can read. */
const MAX_SIDE = 4000;
/** 200 dots an inch is what scanners use for text. */
const PAGE_SCALE = 200 / 72;
const SHOWN = 1600;

/** The picture, or a page of a PDF, turned by quarter turns. See-through parts become white. */
export async function openPage(file: File, page: number | null, turns: number): Promise<HTMLCanvasElement> {
  const flat = page === null ? await fileToCanvas(file, MAX_SIDE) : await renderPage(await openForRender(file), page, PAGE_SCALE);
  const side = turns % 2 === 1;
  const [c] = canvasOf(side ? flat.height : flat.width, side ? flat.width : flat.height);
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2);
  x.rotate((turns * Math.PI) / 2);
  x.drawImage(flat, -flat.width / 2, -flat.height / 2);
  x.resetTransform();
  drop(flat);
  return c;
}

/** A smaller copy to show on the page. The full one is let go after reading. */
export async function shownCopy(c: HTMLCanvasElement): Promise<Blob> {
  const k = Math.min(1, SHOWN / Math.max(c.width, c.height));
  const [s, x] = canvasOf(c.width * k, c.height * k);
  x.drawImage(c, 0, 0, s.width, s.height);
  const blob = await canvasToBlob(s, "image/jpeg", 0.85);
  drop(s);
  return blob;
}

async function findBoxes(c: HTMLCanvasElement, pool: Pool): Promise<Box[]> {
  const [w, h] = findSize(c.width, c.height);
  const [s, x] = canvasOf(w, h);
  x.drawImage(c, 0, 0, w, h);
  const rgba = x.getImageData(0, 0, w, h).data;
  drop(s);
  const map = await pool.run<Float32Array>({ kind: "find", rgba, w, h }, [rgba.buffer]);
  return standUp(boxesFrom(map, w, h, c.width, c.height));
}

/** Cuts one line out of the picture, straightened, 48 pixels high. */
function cutStrip(c: HTMLCanvasElement, b: Box): { rgba: Uint8ClampedArray; w: number } {
  const w = Math.max(16, Math.min(6400, Math.round((b.w * STRIP) / b.h)));
  const s = document.createElement("canvas");
  [s.width, s.height] = [w, STRIP];
  const x = s.getContext("2d", { willReadFrequently: true })!;
  x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff";
  x.fillRect(0, 0, w, STRIP);
  x.setTransform(w / b.w, 0, 0, STRIP / b.h, w / 2, STRIP / 2);
  x.rotate(-b.t);
  x.translate(-b.x, -b.y);
  x.drawImage(c, 0, 0);
  const rgba = x.getImageData(0, 0, w, STRIP).data;
  drop(s);
  return { rgba, w };
}

/** Reads one picture. `onLine` counts the lines as they're done. */
export async function readPage(c: HTMLCanvasElement, pool: Pool, onLine: (done: number, total: number) => void): Promise<{ lines: Line[]; sideways: boolean }> {
  onLine(0, 0);
  const boxes = await findBoxes(c, pool);
  if (onItsSide(boxes)) return { lines: [], sideways: true };
  // The longest lines take longest, so they go first and the helpers finish together.
  const list = [...boxes].sort((a, b) => b.w / b.h - a.w / a.h);
  const strips: { box: Box; letters: Letter[] }[] = [];
  let next = 0;
  onLine(0, list.length);
  await Promise.all(
    Array.from({ length: pool.size }, async () => {
      while (next < list.length) {
        const box = list[next++];
        const { rgba, w } = cutStrip(c, box);
        const letters = await pool.run<Letter[]>({ kind: "read", rgba, w }, [rgba.buffer]);
        strips.push({ box, letters });
        onLine(strips.length, list.length);
      }
    }),
  );
  return { lines: layOut(dropRepeats(strips).map((s) => ({ box: s.box, words: wordsOf(s.box, s.letters) }))), sideways: false };
}

export interface ReadResult {
  lines: Line[];
  turns: number;
  width: number;
  height: number;
  shown: Blob;
  /** Printed text was found. */
  found: boolean;
}

/** Opens and reads. A picture lying on its side is turned by itself, one way and then the other. */
export async function readFile(file: File, page: number | null, turns: number, pool: Pool, onLine: (done: number, total: number) => void): Promise<ReadResult> {
  const attempt = async (t: number) => {
    const c = await openPage(file, page, t);
    try {
      const r = await readPage(c, pool, onLine);
      return { ...r, turns: t, width: c.width, height: c.height, shown: await shownCopy(c), found: looksRead(r.lines) };
    } finally {
      drop(c);
    }
  };
  const first = await attempt(turns);
  if (!first.sideways) return first;
  const one = await attempt((turns + 3) % 4);
  if (one.found) return one;
  const other = await attempt((turns + 1) % 4);
  return other.found ? other : first;
}
