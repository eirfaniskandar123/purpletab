import { mixHex } from "@/lib/ui-theme/scale";
import { contrastRatio, rgba } from "./css";

/** The eight effects of the CSS effects tool. Each one turns its settings into plain CSS to copy. */

export interface EffectSettings {
  glass: { blur: number; tint: number; radius: number; colour: string };
  soft: { colour: string; depth: number; radius: number; pressed: boolean };
  glow: { colour: string; size: number; pulse: boolean };
  edge: { from: string; to: string; width: number; radius: number; angle: number; inside: string };
  ink: { text: string; from: string; to: string; angle: number };
  loading: { colour: string; seconds: number; radius: number };
  lift: { up: number; shadow: number; ms: number };
  blob: { colour: string; move: boolean; shape: string };
}
export type EffectId = keyof EffectSettings;

export const EFFECT_START: EffectSettings = {
  glass: { blur: 14, tint: 22, radius: 20, colour: "#ffffff" },
  soft: { colour: "#e6e9ef", depth: 10, radius: 24, pressed: false },
  glow: { colour: "#f25a18", size: 26, pulse: true },
  edge: { from: "#f25a18", to: "#7c5cff", width: 3, radius: 18, angle: 120, inside: "#ffffff" },
  ink: { text: "Make it yours", from: "#f25a18", to: "#c026d3", angle: 90 },
  loading: { colour: "#e4e8ed", seconds: 1.6, radius: 10 },
  lift: { up: 6, shadow: 22, ms: 200 },
  blob: { colour: "#f5b301", move: true, shape: "58% 42% 38% 62% / 46% 58% 42% 54%" },
};

/** People can ask their device for less motion. The animated effects stop for them. */
const still = (cls: string) => `\n\n@media (prefers-reduced-motion: reduce) {\n  .${cls} { animation: none; }\n}`;

/** Dark or white text, whichever is easier to read on a colour. */
export const readable = (bg: string) => (contrastRatio("#0f1115", bg) >= contrastRatio("#ffffff", bg) ? "#0f1115" : "#ffffff");

const CSS: { [K in EffectId]: (s: EffectSettings[K]) => string } = {
  glass: (s) => {
    const filter = `blur(${s.blur}px) saturate(160%)`;
    return `.glass {
  background: ${rgba(s.colour, s.tint)};
  -webkit-backdrop-filter: ${filter};
  backdrop-filter: ${filter};
  border: 1px solid ${rgba(s.colour, Math.min(100, s.tint + 20))};
  border-radius: ${s.radius}px;
}`;
  },
  soft: (s) => {
    const i = s.pressed ? "inset " : "";
    return `/* The page behind it needs the same colour: ${s.colour} */
.soft {
  background: ${s.colour};
  border-radius: ${s.radius}px;
  box-shadow:
    ${i}${s.depth}px ${s.depth}px ${s.depth * 2}px ${mixHex("#000000", s.colour, 0.16)},
    ${i}-${s.depth}px -${s.depth}px ${s.depth * 2}px ${mixHex("#ffffff", s.colour, 0.75)};
}`;
  },
  glow: (s) => `.glow {
  background: ${s.colour};
  color: ${readable(s.colour)};
  box-shadow: 0 0 ${s.size}px ${rgba(s.colour, 60)};${s.pulse ? "\n  animation: glow 2.4s ease-in-out infinite alternate;" : ""}
}${s.pulse ? `\n\n@keyframes glow {\n  to { box-shadow: 0 0 ${Math.round(s.size * 1.7)}px ${rgba(s.colour, 80)}; }\n}${still("glow")}` : ""}`,
  edge: (s) => `.edge {
  border: ${s.width}px solid transparent;
  border-radius: ${s.radius}px;
  background:
    linear-gradient(${s.inside}, ${s.inside}) padding-box,
    linear-gradient(${s.angle}deg, ${s.from}, ${s.to}) border-box;
}`,
  ink: (s) => `.ink {
  color: ${s.from}; /* for browsers that can't do it */
  background: linear-gradient(${s.angle}deg, ${s.from}, ${s.to});
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}`,
  loading: (s) => `.loading {
  border-radius: ${s.radius}px;
  background: linear-gradient(
    100deg, ${s.colour} 40%, ${mixHex("#ffffff", s.colour, 0.65)} 50%, ${s.colour} 60%
  );
  background-size: 200% 100%;
  animation: loading ${s.seconds}s linear infinite;
}

@keyframes loading {
  from { background-position: 100% 0; }
  to { background-position: -100% 0; }
}${still("loading")}`,
  lift: (s) => `.lift {
  transition: transform ${s.ms}ms ease-out, box-shadow ${s.ms}ms ease-out;
}

.lift:hover,
.lift:focus-visible {
  transform: translateY(-${s.up}px);
  box-shadow: 0 ${Math.round(s.shadow * 0.6)}px ${s.shadow}px -${Math.round(s.shadow * 0.25)}px rgb(15 23 42 / 0.28);
}

@media (prefers-reduced-motion: reduce) {
  .lift { transition: none; }
}`,
  blob: (s) => `.blob {
  background: ${s.colour};
  border-radius: ${s.shape};${s.move ? "\n  animation: blob 9s ease-in-out infinite alternate;" : ""}
}${s.move ? `\n\n@keyframes blob {\n  to {\n    border-radius: ${s.shape.split(" / ").reverse().join(" / ")};\n    transform: rotate(14deg);\n  }\n}${still("blob")}` : ""}`,
};

export const effectCss = <K extends EffectId>(id: K, s: EffectSettings[K]): string => CSS[id](s);

/** A new blob: eight corner sizes between 30% and 70%. */
export function blobShape(rnd: () => number = Math.random): string {
  const four = () => Array.from({ length: 4 }, () => `${30 + Math.round(rnd() * 40)}%`).join(" ");
  return `${four()} / ${four()}`;
}
