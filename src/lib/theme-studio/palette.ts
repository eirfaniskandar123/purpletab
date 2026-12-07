import { clampChroma, converter, formatHex, parse, wcagContrast, type Oklch } from "culori";

const toOklch = converter("oklch");

export const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
export type Step = (typeof STEPS)[number];
export type Scale = Record<Step, string>;

export const NEUTRALS = {
  zinc: {
    label: "Zinc",
    light: { background: "#ffffff", foreground: "#09090b", card: "#ffffff", muted: "#f4f4f5", mutedForeground: "#71717a", border: "#e4e4e7" },
    dark: { background: "#09090b", foreground: "#fafafa", card: "#18181b", muted: "#27272a", mutedForeground: "#a1a1aa", border: "#27272a" },
  },
  slate: {
    label: "Slate",
    light: { background: "#ffffff", foreground: "#020617", card: "#ffffff", muted: "#f1f5f9", mutedForeground: "#64748b", border: "#e2e8f0" },
    dark: { background: "#020617", foreground: "#f8fafc", card: "#0f172a", muted: "#1e293b", mutedForeground: "#94a3b8", border: "#1e293b" },
  },
  stone: {
    label: "Stone",
    light: { background: "#ffffff", foreground: "#0c0a09", card: "#ffffff", muted: "#f5f5f4", mutedForeground: "#78716c", border: "#e7e5e4" },
    dark: { background: "#0c0a09", foreground: "#fafaf9", card: "#1c1917", muted: "#292524", mutedForeground: "#a8a29e", border: "#292524" },
  },
  gray: {
    label: "Gray",
    light: { background: "#ffffff", foreground: "#030712", card: "#ffffff", muted: "#f3f4f6", mutedForeground: "#6b7280", border: "#e5e7eb" },
    dark: { background: "#030712", foreground: "#f9fafb", card: "#111827", muted: "#1f2937", mutedForeground: "#9ca3af", border: "#1f2937" },
  },
} as const;
export type NeutralId = keyof typeof NEUTRALS;

/** bunny = the font's id on Bunny Fonts (Laravel's default font host), or null when it isn't there. */
export const FONTS = {
  geist: { label: "Geist", stack: ['"Geist"', "ui-sans-serif", "system-ui", "sans-serif"], family: "Geist", bunny: null },
  figtree: { label: "Figtree", stack: ['"Figtree"', "ui-sans-serif", "system-ui", "sans-serif"], family: "Figtree", bunny: "figtree:400,500,600,700" },
  nunito: { label: "Nunito", stack: ['"Nunito"', "ui-sans-serif", "system-ui", "sans-serif"], family: "Nunito", bunny: "nunito:400,500,600,700" },
  inter: { label: "Inter", stack: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"], family: "Inter", bunny: "inter:400,500,600,700" },
  system: { label: "System", stack: ["ui-sans-serif", "system-ui", "-apple-system", '"Segoe UI"', "Roboto", "sans-serif"], family: "System", bunny: null },
} as const;
export type FontId = keyof typeof FONTS;

export interface ThemeInput {
  name: string;
  brand: string;
  neutral: NeutralId;
  /** rem */
  radius: number;
  font: FontId;
  /** A font that isn't in FONTS (uploaded, or read from a template). Used instead of FONTS[font]. */
  fontStack?: string;
}

export interface Tokens {
  background: string;
  foreground: string;
  card: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  ring: string;
}

export interface Theme extends ThemeInput {
  scale: Scale;
  light: Tokens;
  dark: Tokens;
}

/** Normalise any CSS colour to #rrggbb, or null if it can't be read. */
export function toHex(color: string): string | null {
  const c = parse(color.trim());
  return c ? formatHex(c) : null;
}

export function oklchOf(hex: string): Oklch {
  return toOklch(parse(hex)!)!;
}

/** An 11-step scale around the brand colour (500 = the brand), built in OKLCH so steps look even. */
export function buildScale(brandHex: string): Scale {
  const b = oklchOf(brandHex);
  const L = b.l;
  const C = b.c ?? 0;
  const H = b.h ?? 0;
  const lighter: [Step, number, number][] = [
    ["50", 0.95, 0.12],
    ["100", 0.88, 0.22],
    ["200", 0.75, 0.4],
    ["300", 0.55, 0.62],
    ["400", 0.3, 0.82],
  ];
  const darker: [Step, number, number][] = [
    ["600", 0.88, 0.92],
    ["700", 0.76, 0.82],
    ["800", 0.64, 0.7],
    ["900", 0.52, 0.58],
    ["950", 0.4, 0.45],
  ];
  const out = { "500": formatHex(b) } as Scale;
  for (const [step, w, cf] of lighter) {
    out[step] = formatHex(clampChroma({ mode: "oklch", l: L + (0.985 - L) * w, c: C * cf, h: H }, "oklch"));
  }
  for (const [step, f, cf] of darker) {
    out[step] = formatHex(clampChroma({ mode: "oklch", l: L * f, c: C * cf, h: H }, "oklch"));
  }
  return out;
}

export function contrast(a: string, b: string): number {
  return wcagContrast(a, b);
}

/** White or the near-black text colour, whichever reads better on the background. */
export function onColor(bg: string, dark: string): string {
  return contrast(bg, "#ffffff") >= contrast(bg, dark) ? "#ffffff" : dark;
}

export function mix(a: string, b: string, t: number): string {
  const A = parse(a)!;
  const B = parse(b)!;
  const ra = converter("rgb")(A)!;
  const rb = converter("rgb")(B)!;
  return formatHex({ mode: "rgb", r: ra.r + (rb.r - ra.r) * t, g: ra.g + (rb.g - ra.g) * t, b: ra.b + (rb.b - ra.b) * t });
}

export function buildTheme(input: ThemeInput): Theme {
  const brand = toHex(input.brand) ?? "#7c3aed";
  const scale = buildScale(brand);
  const n = NEUTRALS[input.neutral];
  const light: Tokens = {
    ...n.light,
    primary: brand,
    primaryForeground: onColor(brand, n.light.foreground),
    accent: scale["50"],
    accentForeground: scale["800"],
    destructive: "#dc2626",
    ring: brand,
  };
  const dark: Tokens = {
    ...n.dark,
    primary: scale["400"],
    primaryForeground: onColor(scale["400"], n.dark.background),
    accent: mix(n.dark.background, brand, 0.2),
    accentForeground: scale["200"],
    destructive: "#f87171",
    ring: scale["400"],
  };
  return { ...input, brand, scale, light, dark };
}

/** Pull a theme out of pasted code: a primary colour plus optional radius. */
export function importTheme(text: string): Partial<ThemeInput> | null {
  const patterns = [
    /--(?:color-)?primary\s*:\s*([^;\n]+)/i,
    /\$primary\s*:\s*([^;\n!]+)/i,
    /--bs-primary\s*:\s*([^;\n]+)/i,
    /["']?primary["']?\s*[:=]\s*["']?(#[0-9a-f]{3,8}|oklch\([^)]+\)|rgb\([^)]+\)|hsl\([^)]+\))/i,
    /primary\s*[:=]\s*Color\(0x[fF]{2}([0-9a-fA-F]{6})\)/,
  ];
  let brand: string | null = null;
  for (const p of patterns) {
    const m = text.match(p);
    if (!m) continue;
    const raw = m[1].trim();
    brand = toHex(/^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw}` : raw);
    if (brand) break;
  }
  if (!brand) {
    const hex = text.match(/#[0-9a-fA-F]{6}\b/);
    brand = hex ? toHex(hex[0]) : null;
  }
  if (!brand) return null;
  const out: Partial<ThemeInput> = { brand };
  const r = text.match(/(?:--radius|\$border-radius)\s*:\s*([\d.]+)rem/);
  if (r) out.radius = Number(r[1]);
  return out;
}
