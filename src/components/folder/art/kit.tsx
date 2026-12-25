import type { CSSProperties, ReactNode } from "react";

/**
 * What the tools' pictures are made of (one picture for each tool, in the files beside this one). They show in a section's folder.
 * `an` names the movement that plays once when the picture shows (folder-page.css). In a drawing, sizes are on a sheet of
 * 120 by 90. On a phone that sheet is about 150 pixels wide, so nothing may be thinner than 2 or have letters under 9.
 */
type Style = CSSProperties;
export type Move = "grow" | "shrink" | "show" | "rise" | "wipe" | "turn" | "fill" | "cut" | "slide" | "gone" | "tip";

/** Where a moving part starts: how far off, or how large. `wait` is in seconds. */
interface Start {
  dx?: string;
  dy?: string;
  from?: number;
  wait?: number;
}

const moved = (an: Move | undefined, { dx, dy, from, wait, ...style }: Style & Start) =>
  (an ? { ...style, "--fp-do": `fp-${an}`, "--fp-dx": dx, "--fp-dy": dy, "--fp-from": from, animationDelay: wait === undefined ? undefined : `${wait}s` } : style) as Style;

export const INK = "#0f1115";
export const GREY = "#c3c9d2";
export const RED = "#dc3a40";
export const GREEN = "#1f9d55";
/** The colour of the folder that shows the picture, and a light one of it. */
export const KIND = "var(--back)";
export const SOFT = "color-mix(in oklab, var(--back) 28%, #fff)";
export const MONO = "var(--font-mono)";

/* Parts laid over the photo, in % and cqw */

/** Any shape. */
export const Box = ({ an, className = "", children, ...style }: { an?: Move; className?: string; children?: ReactNode } & Style & Start) => (
  <i className={`${className}${an ? " fp-an" : ""}`} style={moved(an, style)}>
    {children}
  </i>
);
/** The photo, or a part of it. */
export const Photo = ({ className = "", ...rest }: Parameters<typeof Box>[0]) => <Box className={`fp-photo ${className}`} {...rest} />;
/** The black label with a file type. */
export const Tag = ({ children, an = "rise", className = "", ...style }: { an?: Move; className?: string; children: ReactNode } & Style) => (
  <span className={`fp-tag fp-an ${className}`} style={moved(an, { right: "9%", bottom: "9%", ...style })}>
    {children}
  </span>
);
/** Lines drawn over the photo, on the 120 by 90 sheet. */
export const Lines = ({ children, d, width = 2.4 }: { children?: ReactNode; d?: string; width?: number }) => (
  <svg viewBox="0 0 120 90" fill="none" stroke={INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    {d ? <path d={d} /> : children}
  </svg>
);
export const BASE = { inset: "13% 15%", borderRadius: 2 } as const;

/* Drawings on the 120 by 90 sheet */

export const Sheet = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 120 90" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
/** Parts that move together. Distances are in units of the sheet, like "12px". */
export const Go = ({ an, children, ...start }: { an: Move; children: ReactNode } & Start) => (
  <g className="fp-an" style={moved(an, start)}>
    {children}
  </g>
);
export const Ink = ({ d, c = INK, w = 2.4, dash }: { d: string; c?: string; w?: number; dash?: string }) => <path d={d} stroke={c} strokeWidth={w} strokeDasharray={dash} />;
export const Fill = ({ d, c = INK, o }: { d: string; c?: string; o?: number }) => <path d={d} fill={c} fillOpacity={o} />;
/** An arrow to the right, 11 long. */
export const Arrow = ({ x, y, both }: { x: number; y: number; both?: boolean }) => <Ink d={`M${x} ${y}h11m-4-4 4 4-4 4${both ? `M${x + 4} ${y - 4}l-4 4 4 4` : ""}`} />;
export const Words = ({ x, y, s = 12, c = INK, w = 600, mid, font, children }: { x: number; y: number; s?: number; c?: string; w?: number; mid?: boolean; font?: string; children: ReactNode }) => (
  <text x={x} y={y} fill={c} fontSize={s} fontWeight={w} textAnchor={mid ? "middle" : undefined} style={{ fontFamily: font, letterSpacing: font === MONO ? "-0.04em" : "-0.03em", whiteSpace: "pre" }}>
    {children}
  </text>
);
/** A white card with a soft edge under it. */
export const Card = ({ x, y, w, h, r = 2, c = "#fff" }: { x: number; y: number; w: number; h: number; r?: number; c?: string }) => (
  <>
    <rect x={x} y={y + 1.4} width={w} height={h} rx={r} fill={INK} fillOpacity={0.16} />
    <rect x={x} y={y} width={w} height={h} rx={r} fill={c} />
  </>
);
/** Lines of text: one line at each y, the last one shorter. */
export const Text = ({ x, w, at, c = GREY, t = 2.6, end = 0.6 }: { x: number; w: number; at: number[]; c?: string; t?: number; end?: number }) => (
  <Ink c={c} w={t} d={at.map((y, i) => `M${x} ${y}h${i === at.length - 1 ? w * end : w}`).join("")} />
);
/** A page: a heading, some lines and a picture. `plain` leaves out the picture. */
export const Doc = ({ x, y, w, h, plain }: { x: number; y: number; w: number; h: number; plain?: boolean }) => {
  const m = w * 0.15;
  const at = (p: number) => y + h * p;
  const t = Math.max(1.8, h * 0.032);
  return (
    <>
      <Card x={x} y={y} w={w} h={h} />
      <Ink d={`M${x + m} ${at(0.15)}h${w * 0.42}`} w={t * 1.6} />
      <Text x={x + m} w={w * 0.7} t={t} at={(plain ? [0.31, 0.43, 0.55, 0.67, 0.79] : [0.3, 0.41]).map(at)} end={plain ? 0.6 : 0.8} />
      {!plain && (
        <>
          <rect x={x + m} y={at(0.51)} width={w * 0.7} height={h * 0.23} fill={SOFT} />
          <Text x={x + m} w={w * 0.7} t={t} at={[at(0.85)]} />
        </>
      )}
    </>
  );
};
/** A table with a coloured heading row. `mark` colours cells, as "column,row" counted from 0 under the heading. */
export const Table = ({ x, y, cols, rows, rh = 9, head = KIND, mark = {}, blank = [] }: { x: number; y: number; cols: number[]; rows: number; rh?: number; head?: string; mark?: Record<string, string>; blank?: string[] }) => {
  const w = cols.reduce((a, b) => a + b, 0);
  const h = rh * (rows + 1);
  const left = (c: number) => x + cols.slice(0, c).reduce((a, b) => a + b, 0);
  return (
    <>
      <Card x={x} y={y} w={w} h={h} r={1.5} />
      <rect x={x} y={y} width={w} height={rh} rx={1.5} fill={head} />
      {Object.entries(mark).map(([at, c]) => {
        const [cc, r] = at.split(",").map(Number);
        return <rect key={at} x={left(cc)} y={y + rh * (r + 1)} width={cols[cc]} height={rh} fill={c} />;
      })}
      <Ink c="#dfe3e9" w={1} d={`${Array.from({ length: rows - 1 }, (_, r) => `M${x} ${y + rh * (r + 2)}h${w}`).join("")}${cols.slice(1).map((_, c) => `M${left(c + 1)} ${y + rh}v${h - rh}`).join("")}`} />
      <Ink w={2.2} c="#fff" d={cols.map((c, i) => `M${left(i) + 3.5} ${y + rh / 2}h${Math.max(2, c * 0.42)}`).join("")} />
      <Ink
        w={2.2}
        c={GREY}
        d={Array.from({ length: rows }, (_, r) => cols.map((c, i) => (blank.includes(`${i},${r}`) ? "" : `M${left(i) + 3.5} ${y + rh * (r + 1.5)}h${Math.max(2, (c - 7) * [1, 0.65, 0.85, 0.5][(r + i * 2) % 4])}`)).join("")).join("")}
      />
    </>
  );
};
/** The balloon photo, or the middle of it. */
export const Pic = ({ x, y, w, h, o }: { x: number; y: number; w: number; h: number; o?: number }) => (
  <svg x={x} y={y} width={w} height={h} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" opacity={o}>
    <image href="/samples/balloon.svg" width={400} height={300} />
  </svg>
);
/** One frame of film with the photo in it. */
export const Film = ({ x, y, w, h, o }: { x: number; y: number; w: number; h: number; o?: number }) => {
  const e = h * 0.13;
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={2} fill={INK} />
      <Pic x={x + 2} y={y + e} w={w - 4} h={h - e * 2} o={o} />
      <path d={`M${x + 3} ${y + e / 2}h${w - 6}M${x + 3} ${y + h - e / 2}h${w - 6}`} stroke="#fff" strokeWidth={e * 0.42} strokeDasharray="3.4 3.6" strokeLinecap="butt" />
    </>
  );
};
const LOUD = [8, 18, 30, 16, 40, 52, 34, 46, 22, 38, 50, 28, 14, 32, 22, 10];
/** A sound: bars around a line. */
export const Wave = ({ x, y, n = 16, step = 5, tall = 1, c = KIND, t = 2.8 }: { x: number; y: number; n?: number; step?: number; tall?: number; c?: string; t?: number }) => (
  <Ink c={c} w={t} d={LOUD.slice(0, n).map((h, i) => `M${x + i * step} ${y - (h * tall) / 2}v${h * tall}`).join("")} />
);
/** A file with a folded corner. */
export const Paper = ({ x, y, w, h, c = "#fff" }: { x: number; y: number; w: number; h: number; c?: string }) => {
  const f = w * 0.28;
  const d = (dy: number) => `M${x + 2} ${y + dy}h${w - f - 2}l${f} ${f}v${h - f - 2}a2 2 0 0 1-2 2H${x + 2}a2 2 0 0 1-2-2V${y + dy + 2}a2 2 0 0 1 2-2z`;
  return (
    <>
      <Fill d={d(1.4)} o={0.16} />
      <Fill d={d(0)} c={c} />
      <Fill d={`M${x + w - f} ${y}v${f - 2}a2 2 0 0 0 2 2h${f - 2}z`} o={0.22} />
    </>
  );
};
/** A padlock, 22 wide. */
export const Lock = ({ x, y }: { x: number; y: number }) => (
  <>
    <Ink w={3.4} d={`M${x + 5} ${y + 11}V${y + 7}a6 6 0 0 1 12 0v4`} />
    <rect x={x} y={y + 10} width={22} height={17} rx={3} fill={INK} />
    <Ink c="#fff" w={2.6} d={`M${x + 11} ${y + 17}v4`} />
  </>
);
/** The bar that gets shorter: a file made smaller. */
export const Shrunk = () => (
  <>
    <rect x={18} y={75} width={84} height={6} rx={3} fill="#cdd5df" />
    <g className="fp-an" style={{ ...moved("fill", {}), transform: "scaleX(.24)", transformOrigin: "left" }}>
      <rect x={18} y={75} width={84} height={6} rx={3} fill={INK} />
    </g>
  </>
);
/** A round tick or cross. */
export const Mark = ({ x, y, no, r = 7 }: { x: number; y: number; no?: boolean; r?: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill={no ? RED : GREEN} />
    <Ink c="#fff" w={2.2} d={no ? `M${x - 2.4} ${y - 2.4}l4.8 4.8m0-4.8-4.8 4.8` : `M${x - 3} ${y + 0.3}l2.1 2.2 3.9-4.6`} />
  </>
);
