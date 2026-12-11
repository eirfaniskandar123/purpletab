export type TextFont = "bold" | "regular" | "mono";
export type TextStyle = "outline" | "shadow" | "box" | "plain";

export interface TextLayer {
  id: number;
  text: string;
  /** Centre of the text block, 0 to 1 across and down the image. */
  x: number;
  y: number;
  /** Letter height as a percentage of the image width. */
  size: number;
  colour: string;
  /** Outline, shadow or box colour. */
  accent: string;
  font: TextFont;
  style: TextStyle;
  caps: boolean;
}

/** The weight and the CSS variable of a font the site ships, so every device draws the same letters. */
const FONTS: Record<TextFont, { weight: number; variable: string; fallback: string }> = {
  bold: { weight: 800, variable: "--font-onest", fallback: "sans-serif" },
  regular: { weight: 500, variable: "--font-onest", fallback: "sans-serif" },
  mono: { weight: 700, variable: "--font-jetbrains-mono", fallback: "monospace" },
};

export function fontFor(font: TextFont, px: number): string {
  const f = FONTS[font];
  const family = typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(f.variable).trim();
  return `${f.weight} ${Math.round(px)}px ${family ? `${family}, ` : ""}${f.fallback}`;
}

/** Wait until the shipped fonts are ready, so the first drawing doesn't use a stand-in font. */
export async function loadFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all((Object.keys(FONTS) as TextFont[]).map((f) => document.fonts.load(fontFor(f, 40), "Ag").catch(() => [])));
}

/** Break text into lines no wider than `max`. Line breaks typed by the user are kept. */
export function wrapLines(text: string, max: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && measure(next) > max) {
        out.push(line);
        line = w;
      } else line = next;
    }
    out.push(line);
  }
  // Drop empty lines at the end, so a trailing Enter doesn't move the text.
  while (out.length > 1 && out[out.length - 1] === "") out.pop();
  return out;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Draw one layer on a W × H canvas and return its box (for picking and dragging). */
export function drawTextLayer(x: CanvasRenderingContext2D, layer: TextLayer, W: number, H: number): Box | null {
  const text = layer.caps ? layer.text.toUpperCase() : layer.text;
  if (!text.trim()) return null;
  const px = Math.max(6, (layer.size / 100) * W);
  x.save();
  x.font = fontFor(layer.font, px);
  x.textAlign = "center";
  x.textBaseline = "middle";
  const lines = wrapLines(text, W * 0.92, (s) => x.measureText(s).width);
  const lh = px * 1.15;
  const blockW = Math.max(...lines.map((l) => x.measureText(l).width));
  const blockH = lines.length * lh;
  const pad = layer.style === "box" ? px * 0.35 : 0;
  const margin = Math.min(W, H) * 0.02;
  // Keep the whole block on the image.
  const cx = Math.min(Math.max(layer.x * W, blockW / 2 + pad + margin), W - blockW / 2 - pad - margin);
  const cy = Math.min(Math.max(layer.y * H, blockH / 2 + pad + margin), H - blockH / 2 - pad - margin);
  const top = cy - blockH / 2;

  if (layer.style === "box") {
    x.fillStyle = layer.accent;
    const r = px * 0.2;
    const bx = cx - blockW / 2 - pad;
    const by = top - pad;
    const bw = blockW + pad * 2;
    const bh = blockH + pad * 2;
    x.beginPath();
    x.moveTo(bx + r, by);
    x.arcTo(bx + bw, by, bx + bw, by + bh, r);
    x.arcTo(bx + bw, by + bh, bx, by + bh, r);
    x.arcTo(bx, by + bh, bx, by, r);
    x.arcTo(bx, by, bx + bw, by, r);
    x.closePath();
    x.fill();
  }
  lines.forEach((l, i) => {
    const ly = top + lh * (i + 0.5);
    if (layer.style === "outline") {
      x.lineJoin = "round";
      x.miterLimit = 2;
      x.lineWidth = Math.max(2, px * 0.16);
      x.strokeStyle = layer.accent;
      x.strokeText(l, cx, ly);
    }
    if (layer.style === "shadow") {
      x.shadowColor = layer.accent;
      x.shadowBlur = px * 0.25;
      x.shadowOffsetY = px * 0.06;
    }
    x.fillStyle = layer.colour;
    x.fillText(l, cx, ly);
  });
  x.restore();
  return { x: cx - blockW / 2 - pad, y: top - pad, w: blockW + pad * 2, h: blockH + pad * 2 };
}
