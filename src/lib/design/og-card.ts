import { contrastRatio } from "./css";
import { siteFont } from "./samples";

/** The picture people see when a link is shared (Open Graph), drawn at 1200 × 630. */

export type CardLayout = "text" | "centre" | "beside" | "behind";
export interface Card {
  layout: CardLayout;
  title: string;
  /** A small line above the title. */
  small: string;
  site: string;
  /** For the tags, not on the picture. */
  description: string;
  fill: "plain" | "blend" | "dots";
  bg: string;
  bg2: string;
  ink: string;
  accent: string;
  /** Title size, 50 to 110 (%). */
  size: number;
}

export const CARD_W = 1200;
export const CARD_H = 630;
const PAD = 72;
const LEAST = 30;

export const hasPicture = (l: CardLayout) => l === "beside" || l === "behind";

/** Chinese and Japanese have no spaces, so a line can break after any character. */
const WIDE = "\\u2e80-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef";
const PIECES = new RegExp(`[${WIDE}]|[^\\s${WIDE}]+|\\s+`, "gu");

type Measure = (text: string) => number;

/** Lines no wider than `max`. A word that doesn't fit on a line of its own is cut into parts. */
export function breakLines(text: string, max: number, measure: Measure): string[] {
  const out: string[] = [];
  let line = "";
  let space = false;
  for (const piece of text.trim().match(PIECES) ?? []) {
    if (!piece.trim()) {
      space = true;
      continue;
    }
    const next = line ? line + (space ? " " : "") + piece : piece;
    space = false;
    if (measure(next) <= max) {
      line = next;
      continue;
    }
    if (line) out.push(line);
    line = "";
    for (const ch of piece) {
      if (line && measure(line + ch) > max) {
        out.push(line);
        line = ch;
      } else line += ch;
    }
  }
  if (line) out.push(line);
  return out;
}

export interface Fitted {
  size: number;
  lines: string[];
  /** Some of the title didn't fit, even at the smallest size. */
  cut: boolean;
}

/** The largest size that fits in `maxLines`, then narrowed until the lines are about even. */
export function fitTitle(text: string, width: number, maxLines: number, largest: number, measureAt: (size: number) => Measure): Fitted {
  const whole = (size: number) => text.trim().split(/\s+/).every((w) => measureAt(size)(w) <= width || new RegExp(`[${WIDE}]`).test(w));
  let size = largest;
  let lines = breakLines(text, width, measureAt(size));
  while (size > LEAST && (lines.length > maxLines || !whole(size))) {
    size -= 2;
    lines = breakLines(text, width, measureAt(size));
  }
  const measure = measureAt(size);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && measure(`${last}…`) > width) last = last.slice(0, -1).trimEnd();
    kept[maxLines - 1] = `${last}…`;
    return { size, lines: kept, cut: true };
  }
  for (let w = width - 12; w > width * 0.5; w -= 12) {
    const tighter = breakLines(text, w, measure);
    if (tighter.length !== lines.length || (lines.length > 1 && !text.trim().split(/\s+/).every((q) => measure(q) <= w))) break;
    lines = tighter;
  }
  return { size, lines, cut: false };
}

function cover(x: CanvasRenderingContext2D, p: HTMLCanvasElement, a: number, b: number, w: number, h: number) {
  const k = Math.max(w / p.width, h / p.height);
  x.drawImage(p, (p.width - w / k) / 2, (p.height - h / k) / 2, w / k, h / k, a, b, w, h);
}

/** Text that never runs past its box. */
function oneLine(x: CanvasRenderingContext2D, text: string, max: number): string {
  if (x.measureText(text).width <= max) return text;
  let t = text;
  while (t && x.measureText(`${t}…`).width > max) t = t.slice(0, -1).trimEnd();
  return `${t}…`;
}

/** Draws the card and says how the title fitted. */
export function drawCard(x: CanvasRenderingContext2D, c: Card, photo: HTMLCanvasElement | null): Fitted {
  const { layout } = c;
  const centre = layout === "centre";
  const beside = layout === "beside";
  const behind = layout === "behind";
  x.save();
  x.clearRect(0, 0, CARD_W, CARD_H);
  if (c.fill === "blend") {
    const g = x.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, c.bg);
    g.addColorStop(1, c.bg2);
    x.fillStyle = g;
  } else x.fillStyle = c.bg;
  x.fillRect(0, 0, CARD_W, CARD_H);
  if (c.fill === "dots") {
    x.fillStyle = c.bg2;
    for (let a = 20; a < CARD_W; a += 40)
      for (let b = 15; b < CARD_H; b += 40) {
        x.beginPath();
        x.arc(a, b, 3.5, 0, Math.PI * 2);
        x.fill();
      }
  }
  if (beside && photo) cover(x, photo, 740, 0, CARD_W - 740, CARD_H);
  if (behind) {
    if (photo) cover(x, photo, 0, 0, CARD_W, CARD_H);
    const g = x.createLinearGradient(0, 60, 0, CARD_H);
    g.addColorStop(0, "rgba(0,0,0,.15)");
    g.addColorStop(1, "rgba(0,0,0,.82)");
    x.fillStyle = g;
    x.fillRect(0, 0, CARD_W, CARD_H);
  }

  const ink = behind ? "#ffffff" : c.ink;
  const width = beside ? 590 : centre ? 940 : CARD_W - PAD * 2;
  const left = centre ? CARD_W / 2 : PAD;
  x.textAlign = centre ? "center" : "left";
  x.textBaseline = "alphabetic";
  const fitted = fitTitle(c.title.trim() || "Your title", width, beside ? 4 : 3, Math.round((beside ? 76 : 96) * (c.size / 100)), (size) => {
    x.font = siteFont(700, size);
    return (t) => x.measureText(t).width;
  });
  const lead = fitted.size * 1.12;
  const tall = fitted.lines.length * lead;
  const above = c.small.trim() ? 62 : 0;
  let y = behind ? CARD_H - PAD - 74 - tall - above : (CARD_H - 70 - tall - above) / 2 + (centre ? 0 : 4);
  if (above) {
    x.font = siteFont(600, 30);
    x.fillStyle = c.accent;
    x.fillText(oneLine(x, c.small.trim(), width), left, y + 30);
    y += above;
  }
  x.font = siteFont(700, fitted.size);
  x.fillStyle = ink;
  fitted.lines.forEach((l, i) => x.fillText(l, left, y + fitted.size * 0.86 + i * lead));

  const site = siteName(c.site);
  if (site) {
    const base = CARD_H - PAD + 8;
    if (!centre) {
      x.fillStyle = c.accent;
      x.beginPath();
      x.roundRect(PAD, base - 30, 40, 40, 11);
      x.fill();
      x.fillStyle = contrastRatio(c.accent, "#111111") > 4.5 ? "#111111" : "#ffffff";
      x.font = siteFont(700, 24);
      x.textAlign = "center";
      x.fillText([...site][0].toUpperCase(), PAD + 20, base - 1);
      x.textAlign = "left";
    }
    x.fillStyle = ink;
    x.globalAlpha = 0.85;
    x.font = siteFont(500, 28);
    x.fillText(oneLine(x, site, centre ? width : width - 56), centre ? left : PAD + 56, base);
  }
  x.restore();
  return fitted;
}

/** "https://www.example.com/blog/" becomes "www.example.com/blog". */
export const siteName = (site: string) => site.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "");

const attr = (t: string) => t.trim().replace(/\s+/g, " ").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The tags for a page's head. */
export function cardTags(c: Card, file: string): string {
  const url = `https://${siteName(c.site) || "example.com"}`;
  const tags: [string, string, string][] = [
    ["property", "og:type", "website"],
    ["property", "og:url", url],
    ["property", "og:title", c.title],
    ["property", "og:description", c.description],
    ["property", "og:image", `${url}/${file}`],
    ["property", "og:image:width", String(CARD_W)],
    ["property", "og:image:height", String(CARD_H)],
    ["name", "twitter:card", "summary_large_image"],
  ];
  return tags
    .filter(([, , value]) => value.trim())
    .map(([key, name, value]) => `<meta ${key}="${name}" content="${attr(value)}">`)
    .join("\n");
}

/** Things worth fixing before sharing. */
export function cardNotes(c: Card, f: Fitted): string[] {
  const out: string[] = [];
  if (c.layout !== "behind") {
    const worst = Math.min(contrastRatio(c.ink, c.bg), c.fill === "blend" ? contrastRatio(c.ink, c.bg2) : Infinity);
    if (worst < 3) out.push("The title is hard to read on this background. Pick a lighter or darker colour.");
  }
  if (f.cut) out.push("The title is too long to fit, so its end is cut off. Make it shorter.");
  else if (f.size < 50 && c.size >= 60) out.push("The title is long, so it's small. Try for under 60 letters.");
  return out;
}
