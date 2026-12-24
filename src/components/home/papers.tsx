import type { ReactNode } from "react";
import type { PaperId } from "./loose";

/**
 * The loose papers on the homepage: small drawings of the work people bring. Each is a white sheet with one colour,
 * the colour of the open folder (--kind).
 */
export interface Paper {
  /** Width by height of the drawing. */
  size: [number, number];
  art: ReactNode;
}

const Lines = ({ x = 10, w = 60, at, ends = 0.62 }: { x?: number; w?: number; at: number[]; ends?: number }) => (
  <path className="p-line" d={at.map((y, i) => `M${x} ${y}h${i === at.length - 1 ? w * ends : w}`).join("")} />
);

/** Every other square of a board. */
const checks = (n: number, s: number) => Array.from({ length: n * n }, (_, i) => ((i % n) + Math.floor(i / n)) % 2 && `M${(i % n) * s} ${Math.floor(i / n) * s}h${s}v${s}h${-s}z`).filter(Boolean).join("");

const WAVE = [10, 22, 34, 18, 46, 60, 38, 52, 26, 44, 58, 30, 16, 36, 24, 12];
const QR = ["1110111", "1010101", "1110011", "0101100", "1110101", "1011010", "1110111"];

export const PAPERS: Record<PaperId, Paper> = {
  photo: {
    size: [120, 96],
    art: (
      <>
        <path className="p-soft" d="M7 7h106v82H7z" />
        <circle className="p-kind" cx="88" cy="30" r="10" />
        <path className="p-ink" d="M7 89V68l28-28 30 32 14-13 34 30z" />
      </>
    ),
  },
  cutout: {
    size: [96, 104],
    art: (
      <>
        <path className="p-grey" d={checks(8, 12)} />
        <path className="p-kind" d="M28 38h32v36a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10z" />
        <path className="p-stroke" d="M61 46h5a8 8 0 0 1 0 18h-5M36 30c0-6 5-5 5-11M48 30c0-6 5-5 5-11" />
      </>
    ),
  },
  post: {
    size: [74, 124],
    art: (
      <>
        <path className="p-kind" d="M0 0h74v124H0z" />
        <path className="p-white" d="m29 45 20 12-20 12z" />
        <path className="p-line-w" d="M9 104h40M9 113h26" />
        <circle className="p-white" cx="61" cy="107" r="5" />
      </>
    ),
  },
  sign: {
    size: [92, 118],
    art: (
      <>
        <path className="p-ink" d="M10 12h34v6H10z" />
        <Lines w={72} at={[30, 39, 48, 57]} />
        <path className="p-kind-line" d="M14 92c8-22 14-24 14-12s-8 18-3 14 8-14 12-12-2 10 4 8 6-10 11-8 0 8 14 2" />
        <path className="p-line" d="M10 102h50" />
      </>
    ),
  },
  page: {
    size: [92, 118],
    art: (
      <>
        <path className="p-ink" d="M10 12h50v7H10z" />
        <Lines w={72} at={[30, 39, 48]} />
        <path className="p-soft" d="M10 59h72v28H10z" />
        <Lines w={72} at={[98, 107]} />
      </>
    ),
  },
  scan: {
    size: [92, 112],
    art: (
      <>
        <Lines x={18} w={56} at={[26, 36, 70, 80]} />
        <path className="p-soft" d="M14 43h64v18H14z" />
        <path className="p-kind-line" d="M18 52h50M8 22V8h14M70 8h14v14M84 90v14H70M22 104H8V90" />
      </>
    ),
  },
  grid: {
    size: [124, 92],
    art: (
      <>
        <path className="p-kind" d="M0 0h124v16H0z" />
        <path className="p-soft" d="M62 32h31v15H62zM93 62h31v15H93z" />
        <path className="p-rule" d="M0 32h124M0 47h124M0 62h124M0 77h124M31 0v92M62 0v92M93 0v92" />
        <path className="p-line" d="M6 24h16M6 39h12M6 54h18M6 69h14M37 24h14M37 39h18M37 54h10M37 69h16M68 54h16M99 39h14" />
      </>
    ),
  },
  chart: {
    size: [116, 92],
    art: (
      <>
        <path className="p-ink" d="M10 10h40v6H10z" />
        <path className="p-soft" d="M18 54h14v26H18zM62 46h14v34H62z" />
        <path className="p-kind" d="M40 38h14v42H40zM84 26h14v54H84z" />
        <path className="p-stroke" d="M10 80h96" />
      </>
    ),
  },
  ui: {
    size: [120, 92],
    art: (
      <>
        <path className="p-soft" d="M0 0h120v14H0z" />
        <path className="p-ink" d="M10 26h46v6H10z" />
        <path className="p-rule" d="M10.5 40.5h99v16h-99z" />
        <path className="p-line" d="M17 48h32" />
        <rect className="p-kind" x="10" y="66" width="42" height="16" rx="5" />
        <rect className="p-ink" x="82" y="67" width="27" height="14" rx="7" />
        <circle className="p-white" cx="102" cy="74" r="5" />
      </>
    ),
  },
  swatches: {
    size: [74, 122],
    art: (
      <>
        <path className="p-kind" d="M7 7h60v38H7z" />
        <path className="p-kind p-half" d="M7 47h60v18H7z" />
        <path className="p-soft" d="M7 67h60v18H7z" />
        <path className="p-ink" d="M7 87h60v14H7z" />
        <path className="p-line" d="M7 111h34" />
      </>
    ),
  },
  code: {
    size: [114, 96],
    art: (
      <>
        <path className="p-ink" d="M0 0h114v96H0z" />
        <path className="p-kind-line" d="M12 18h26M22 44h20M12 78h14" />
        <path className="p-line-w" d="M46 18h30M22 31h52M50 44h40M32 57h34M22 68h10" />
      </>
    ),
  },
  vector: {
    size: [104, 96],
    art: (
      <>
        <path className="p-line" d="M18 76V22h40M86 20v46H50" />
        <path className="p-kind-line" d="M18 76C18 20 86 78 86 20" />
        <path className="p-ink" d="M13 71h10v10H13zM81 15h10v10H81z" />
        <circle className="p-kind" cx="58" cy="22" r="4" />
        <circle className="p-kind" cx="50" cy="66" r="4" />
      </>
    ),
  },
  qr: {
    size: [94, 94],
    art: <path className="p-ink" d={QR.flatMap((r, y) => [...r].map((c, x) => (c === "1" ? `M${12 + x * 10} ${12 + y * 10}h10v10h-10z` : ""))).join("")} />,
  },
  type: {
    size: [98, 104],
    art: (
      <>
        <text className="p-ink" x="10" y="66" fontSize="62" fontWeight="600" letterSpacing="-4">
          Aa
        </text>
        <path className="p-kind" d="M10 80h42v6H10z" />
        <path className="p-line" d="M10 95h70" />
      </>
    ),
  },
  film: {
    size: [68, 128],
    art: (
      <>
        <path className="p-ink" d="M0 0h68v128H0z" />
        <path className="p-kind" d="M15 5h38v36H15z" />
        <path className="p-kind p-half" d="M15 46h38v36H15z" />
        <path className="p-kind" d="M15 87h38v36H15z" />
        <path className="p-holes" d="M7.5 6v120M60.5 6v120" />
      </>
    ),
  },
  wave: {
    size: [128, 82],
    art: (
      <>
        <path className="p-kind-line" d={WAVE.map((h, i) => `M${12 + i * 7} ${41 - h / 2}v${h}`).join("")} />
        <path className="p-stroke" d="M64 6v70" />
      </>
    ),
  },
  zip: {
    size: [88, 112],
    art: (
      <>
        <path className="p-soft" d="M0 0h88v112H0z" />
        <path className="p-zip" d="M44 0v62" />
        <rect className="p-kind" x="35" y="60" width="18" height="26" rx="5" />
        <circle className="p-white" cx="44" cy="77" r="3.5" />
      </>
    ),
  },
  cite: {
    size: [96, 112],
    art: (
      <>
        <path className="p-kind" d="M10 28c0-10 4-15 12-17l2 5c-4 2-6 4-6 8h6v12H10zM30 28c0-10 4-15 12-17l2 5c-4 2-6 4-6 8h6v12H30z" />
        <Lines w={76} at={[50, 60, 70]} />
        <path className="p-stroke" d="M10 84h24" />
        <Lines w={76} at={[93, 101]} ends={0.4} />
      </>
    ),
  },
  mug: {
    size: [96, 104],
    art: (
      <>
        <path className="p-soft" d="M0 0h96v104H0z" />
        <path className="p-kind p-half" d="M0 76h96v28H0z" />
        <path className="p-ink" d="M28 38h32v36a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10z" />
        <path className="p-stroke" d="M61 46h5a8 8 0 0 1 0 18h-5M36 30c0-6 5-5 5-11M48 30c0-6 5-5 5-11" />
      </>
    ),
  },
  link: {
    size: [128, 74],
    art: (
      <>
        <rect className="p-soft" x="9" y="24" width="110" height="26" rx="13" />
        <circle className="p-kind" cx="23" cy="37" r="5" />
        <path className="p-kind-line" d="M37 37h58" />
        <path className="p-line" d="M12 12h34M12 62h52" />
      </>
    ),
  },
};

export function PaperArt({ id }: { id: PaperId }) {
  const { size, art } = PAPERS[id];
  return (
    <svg viewBox={`0 0 ${size[0]} ${size[1]}`} aria-hidden="true">
      {art}
    </svg>
  );
}
