import { rgba } from "./css";

/** Patterns that repeat without a seam, each drawn as one small SVG tile. */

export interface PatternLook {
  bg: string;
  fg: string;
  /** Space between repeats, in px. */
  size: number;
  /** Line thickness or dot radius, in px. */
  weight: number;
  /** Pattern strength, 0 to 100 (%). */
  strength: number;
}
export interface Tile {
  w: number;
  h: number;
  body: string;
}

const r = (v: number) => String(+v.toFixed(2));
/** An outline. C is swapped for the pattern's colour. */
const line = (d: string, w: number, more = "") => `<path d="${d}" fill="none" stroke="C" stroke-width="${r(w)}"${more}/>`;
const shape = (d: string) => `<path d="${d}" fill="C"/>`;

type Draw = (s: number, w: number) => [w: number, h: number, body: string];
const DRAW = {
  dots: (s, w) => [s, s, `<circle cx="${r(s / 2)}" cy="${r(s / 2)}" r="${r(w)}" fill="C"/>`],
  rings: (s, w) => [s, s, `<circle cx="${r(s / 2)}" cy="${r(s / 2)}" r="${r(s * 0.3)}" fill="none" stroke="C" stroke-width="${r(w)}"/>`],
  grid: (s, w) => [s, s, line(`M0 ${r(w / 2)}H${s}M${r(w / 2)} 0V${s}`, w)],
  lines: (s, w) => [s, s, line(`M${r(-s / 2)} ${r(s / 2)}L${r(s / 2)} ${r(-s / 2)}M0 ${s}L${s} 0M${r(s / 2)} ${r(s * 1.5)}L${r(s * 1.5)} ${r(s / 2)}`, w)],
  checks: (s) => [s, s, shape(`M0 0h${r(s / 2)}v${r(s / 2)}H0zM${r(s / 2)} ${r(s / 2)}h${r(s / 2)}v${r(s / 2)}h-${r(s / 2)}z`)],
  crosses: (s, w) => [s, s, line(`M${r(s / 2)} ${r(s * 0.3)}V${r(s * 0.7)}M${r(s * 0.3)} ${r(s / 2)}H${r(s * 0.7)}`, w, ' stroke-linecap="round"')],
  zigzag: (s, w) => [s, s / 2, line(`M0 ${r(s * 0.4)}L${r(s / 2)} ${r(s * 0.1)}L${s} ${r(s * 0.4)}`, w, ' stroke-linecap="square"')],
  waves: (s, w) => [s, s / 2, line(`M0 ${r(s / 4)}Q${r(s / 4)} 0 ${r(s / 2)} ${r(s / 4)}T${s} ${r(s / 4)}`, w, ' stroke-linecap="square"')],
  triangles: (s) => [s, s, shape(`M0 ${s}L${r(s / 2)} 0L${s} ${s}z`)],
  hexagons: (s, w) => {
    const a = s / 2;
    const h = a * Math.sqrt(3);
    return [+r(3 * a), +r(h), line(`M0 ${r(h / 2)}H${r(a / 2)}L${r(a)} 0H${r(2 * a)}L${r(2.5 * a)} ${r(h / 2)}L${r(2 * a)} ${r(h)}H${r(a)}L${r(a / 2)} ${r(h / 2)}M${r(2.5 * a)} ${r(h / 2)}H${r(3 * a)}`, w)];
  },
  bricks: (s, w) => [s * 2, s, line(`M0 ${r(w / 2)}H${s * 2}M0 ${r(s / 2 + w / 2)}H${s * 2}M${r(s / 2)} 0V${r(s / 2)}M${r(s * 1.5)} ${r(s / 2)}V${s}`, w)],
  scales: (s, w) => {
    const a = s / 2;
    return [s, s, line(`M0 0A${r(a)} ${r(a)} 0 0 0 ${s} 0M${r(-a)} ${r(a)}A${r(a)} ${r(a)} 0 0 0 ${r(a)} ${r(a)}A${r(a)} ${r(a)} 0 0 0 ${r(3 * a)} ${r(a)}`, w)];
  },
} satisfies Record<string, Draw>;

export type PatternId = keyof typeof DRAW;
export const PATTERNS: { id: PatternId; name: string }[] = [
  { id: "dots", name: "Dots" },
  { id: "rings", name: "Rings" },
  { id: "grid", name: "Grid" },
  { id: "lines", name: "Lines" },
  { id: "checks", name: "Checks" },
  { id: "crosses", name: "Crosses" },
  { id: "zigzag", name: "Zigzag" },
  { id: "waves", name: "Waves" },
  { id: "triangles", name: "Triangles" },
  { id: "hexagons", name: "Hexagons" },
  { id: "bricks", name: "Bricks" },
  { id: "scales", name: "Scales" },
];

export function tile(id: PatternId, p: PatternLook): Tile {
  const [w, h, body] = DRAW[id](p.size, p.weight);
  const coloured = body.replaceAll('"C"', `"${p.fg}"`);
  return { w, h, body: p.strength < 100 ? `<g opacity="${p.strength / 100}">${coloured}</g>` : coloured };
}

/** The tile as a file. With `bg` it has its background too; without, it's see-through. */
export const tileSvg = (t: Tile, bg?: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${t.w}" height="${t.h}" viewBox="0 0 ${t.w} ${t.h}">${bg ? `<rect width="${t.w}" height="${t.h}" fill="${bg}"/>` : ""}${t.body}</svg>`;

/** The pattern filling a whole picture, for the PNG. */
export const pictureSvg = (t: Tile, bg: string, w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><pattern id="p" width="${t.w}" height="${t.h}" patternUnits="userSpaceOnUse">${t.body}</pattern></defs><rect width="${w}" height="${h}" fill="${bg}"/><rect width="${w}" height="${h}" fill="url(#p)"/></svg>`;

/** SVG code inside a CSS url("…"). */
export const svgUrl = (svg: string) => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[<>#%{}]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}")`;

export function patternStyle(id: PatternId, p: PatternLook): { backgroundColor: string; backgroundImage: string; backgroundSize: string } {
  const t = tile(id, p);
  return { backgroundColor: p.bg, backgroundImage: svgUrl(tileSvg(t)), backgroundSize: `${t.w}px ${t.h}px` };
}

/* ---------- soft colours ---------- */

export interface Mesh {
  bg: string;
  colours: string[];
  /** How far each colour reaches, 25 to 90 (%). */
  spread: number;
  /** Where the colours sit, in % from the left and top. */
  at: [number, number][];
}

export const meshSpots = (n: number, rnd: () => number = Math.random): [number, number][] => Array.from({ length: n }, () => [Math.round(rnd() * 100), Math.round(rnd() * 100)]);

export function meshStyle(m: Mesh): { backgroundColor: string; backgroundImage: string } {
  return { backgroundColor: m.bg, backgroundImage: m.colours.map((c, i) => `radial-gradient(circle at ${m.at[i][0]}% ${m.at[i][1]}%, ${c} 0%, ${rgba(c, 0)} ${m.spread}%)`).join(",\n    ") };
}

/** The same blend on a canvas. CSS measures a circle's size to the corner furthest from its middle. */
export function paintMesh(x: CanvasRenderingContext2D, m: Mesh, w: number, h: number) {
  x.fillStyle = m.bg;
  x.fillRect(0, 0, w, h);
  for (let i = m.colours.length - 1; i >= 0; i--) {
    const cx = (m.at[i][0] / 100) * w;
    const cy = (m.at[i][1] / 100) * h;
    const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, (far * m.spread) / 100);
    g.addColorStop(0, m.colours[i]);
    g.addColorStop(1, `${m.colours[i]}00`);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
}

/** CSS to copy. */
export function backgroundCss(s: { backgroundColor: string; backgroundImage: string; backgroundSize?: string }): string {
  const image = s.backgroundImage.includes("\n") ? `\n    ${s.backgroundImage}` : ` ${s.backgroundImage}`;
  return `.background {\n  background-color: ${s.backgroundColor};\n  background-image:${image};${s.backgroundSize ? `\n  background-size: ${s.backgroundSize};` : ""}\n}`;
}
