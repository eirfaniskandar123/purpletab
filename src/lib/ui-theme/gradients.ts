/**
 * Gradients in ui.css (2.3).
 *
 * - The theme gradient, from Theme Builder: --ui-gradient, used by ui-bg-gradient and ui-text-gradient,
 *   plus ui-bg-gradient-{colour} for any theme colour.
 * - Building blocks for any other gradient (the "gradients" utility group):
 *   ui-bg-linear-to-r / ui-bg-linear-45 / ui-bg-radial / ui-bg-conic for the shape,
 *   ui-from-{colour}, ui-via-{colour}, ui-to-{colour} for the colours and ui-from-10% … for where they sit.
 *
 * Colours mix in OKLab where the browser can (no grey middle between blue and yellow), through
 * --ui-gradient-space, which is only set inside @supports.
 */
import { BREAKPOINT_NAMES, SHADES, colorNames, type UiSettings } from "./settings";

const rule = (selector: string, lines: string[]) => `${selector} {\n${lines.map((l) => `  ${l}`).join("\n")}\n}`;
const indent = (block: string) => block.replace(/^(?=.)/gm, "  ");

/** "primary-800" → var(--ui-primary-800). */
export const colourVar = (ref: string) => `var(--ui-${ref})`;

/** The theme gradient as a CSS value (for :root). */
export function themeGradient(s: UiSettings): string {
  const g = s.gradient;
  const stops = [g.from, g.via, g.to].filter(Boolean).map(colourVar).join(", ");
  return `linear-gradient(var(--ui-gradient-angle) var(--ui-gradient-space,), ${stops})`;
}

/** Variables for :root: the angle and the gradient. */
export function gradientVars(s: UiSettings): string[] {
  return [`--ui-gradient-angle: ${s.gradient.angle}deg;`, `--ui-gradient: ${themeGradient(s)};  /* ui-bg-gradient, ui-text-gradient */`];
}

/** Mix colours in OKLab where the browser can. Top level, before the components. */
export const GRADIENT_SPACE = "@supports (background-image: linear-gradient(in oklab, red, blue)) {\n  :root {\n    --ui-gradient-space: in oklab;\n  }\n}";

/** The one-class shortcuts. */
export function gradientShortcuts(s: UiSettings): string[] {
  return [
    rule(".ui-bg-gradient", ["background-image: var(--ui-gradient);"]),
    rule(".ui-text-gradient", [
      "background-image: var(--ui-gradient);",
      "-webkit-background-clip: text;",
      "background-clip: text;",
      "color: transparent;",
      "-webkit-box-decoration-break: clone;",
      "box-decoration-break: clone;",
      // Room for the tails of g, p and y, which would otherwise lose their colour.
      "padding-bottom: .1em;",
    ]),
    ...colorNames(s).map((c) => rule(`.ui-bg-gradient-${c}`, [`background-image: linear-gradient(var(--ui-gradient-angle) var(--ui-gradient-space,), var(--ui-${c}), var(--ui-${c}-800));`])),
  ];
}

/** Linear directions and angles: [class suffix, the start of linear-gradient()]. */
export const LINEAR: [string, string][] = [
  ["to-t", "to top"],
  ["to-tr", "to top right"],
  ["to-r", "to right"],
  ["to-br", "to bottom right"],
  ["to-b", "to bottom"],
  ["to-bl", "to bottom left"],
  ["to-l", "to left"],
  ["to-tl", "to top left"],
  ...[0, 45, 90, 135, 180, 225, 270, 315].map((a): [string, string] => [String(a), `${a}deg`]),
];
export const STOP_POSITIONS = Array.from({ length: 21 }, (_, i) => i * 5);

/** The colours a stop can be: [name, value]. */
export function gradientColours(s: UiSettings): [string, string][] {
  return [
    ["page", "var(--ui-bg)"],
    ["surface", "var(--ui-surface)"],
    ["white", "#fff"],
    ["black", "#000"],
    ["transparent", "transparent"],
    ...colorNames(s).flatMap((c): [string, string][] => [[c, `var(--ui-${c})`], ...SHADES.map((sh): [string, string] => [`${c}-${sh}`, `var(--ui-${c}-${sh})`])]),
  ];
}

/** The parts of a gradient, which don't pass down to children (a child with its own gradient starts fresh). */
const PARTS = ["position", "from", "via-stop", "to", "from-position", "via-position", "to-position"];

/** The building blocks (the "gradients" utility group). `screens`: add sm: … xxl: versions of the linear directions. */
export function gradientUtilities(s: UiSettings, screens: boolean): string[] {
  const linear = LINEAR.map(([k]) => `.ui-bg-linear-${k}`);
  const shapes = [...linear, ".ui-bg-radial", ".ui-bg-conic"];
  const stops = "var(--ui-gradient-from, transparent) var(--ui-gradient-from-position, 0%), var(--ui-gradient-via-stop,) var(--ui-gradient-to, transparent) var(--ui-gradient-to-position, 100%)";
  const out = [
    ...PARTS.map((p) => `@property --ui-gradient-${p} {\n  syntax: "*";\n  inherits: false;\n}`),
    rule(shapes.join(",\n"), [`--ui-gradient-stops: ${stops};`]),
    rule(linear.join(",\n"), ["background-image: linear-gradient(var(--ui-gradient-position, to bottom) var(--ui-gradient-space,), var(--ui-gradient-stops));"]),
    ...LINEAR.map(([k, v]) => rule(`.ui-bg-linear-${k}`, [`--ui-gradient-position: ${v};`])),
    rule(".ui-bg-radial", ["background-image: radial-gradient(ellipse at center var(--ui-gradient-space,), var(--ui-gradient-stops));"]),
    rule(".ui-bg-conic", ["background-image: conic-gradient(from 0deg at center var(--ui-gradient-space,), var(--ui-gradient-stops));"]),
  ];
  for (const [name, value] of gradientColours(s)) {
    out.push(rule(`.ui-from-${name}`, [`--ui-gradient-from: ${value};`]));
    out.push(rule(`.ui-via-${name}`, [`--ui-gradient-via-stop: ${value} var(--ui-gradient-via-position, 50%),;`]));
    out.push(rule(`.ui-to-${name}`, [`--ui-gradient-to: ${value};`]));
  }
  for (const p of STOP_POSITIONS) for (const k of ["from", "via", "to"]) out.push(rule(`.ui-${k}-${p}\\%`, [`--ui-gradient-${k}-position: ${p}%;`]));
  out.push(
    rule(".ui-bg-clip-text", ["-webkit-background-clip: text;", "background-clip: text;"]),
    rule(".ui-text-transparent", ["color: transparent;"]),
  );
  if (screens) {
    // A screen size changes the direction of a gradient the element already has: ui-bg-linear-to-b md:ui-bg-linear-to-r.
    for (const bp of BREAKPOINT_NAMES) {
      out.push(`@media (min-width: ${s.breakpoints[bp]}px) {\n${indent(LINEAR.map(([k, v]) => rule(`.${bp}\\:ui-bg-linear-${k}`, [`--ui-gradient-position: ${v};`])).join("\n"))}\n}`);
    }
  }
  return out;
}
