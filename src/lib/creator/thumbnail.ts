import { contrastRatio } from "@/lib/design/css";
import { siteFont } from "@/lib/design/samples";
import { cover, inkOn, type Pic } from "./art";
import { fitText, oneLine } from "./fit";

/** A video thumbnail, laid out on 1280 × 720. Scale the drawing for larger pictures. */

export const TH_W = 1280;
export const TH_H = 720;

export type ThumbLayout = "side" | "big" | "number" | "compare";
export type LetterStyle = "outline" | "shadow" | "box" | "plain";
export type ThumbBack = "plain" | "blend" | "rays" | "photo";
export interface Thumb {
  id: string;
  layout: ThumbLayout;
  words: string;
  /** Words from `words` that get the second colour. */
  marked: string;
  number: string;
  badge: string;
  style: LetterStyle;
  /** Letter size, in %. */
  size: number;
  ink: string;
  accent: string;
  back: ThumbBack;
  bg: string;
  bg2: string;
  arrow: boolean;
  flip: boolean;
  /** Cut the person out of the photo. */
  cut: boolean;
  line: boolean;
  /** Photo size, in %. */
  zoom: number;
  /** How far the words and the photo were moved. */
  tx: number;
  ty: number;
  px: number;
  py: number;
}

const FIRST: Thumb = {
  id: "a",
  layout: "side",
  words: "30 days with no sun",
  marked: "no sun",
  number: "5",
  badge: "DAY 30",
  style: "outline",
  size: 100,
  ink: "#ffffff",
  accent: "#ffd400",
  back: "rays",
  bg: "#0b5d3b",
  bg2: "#12804f",
  arrow: true,
  flip: false,
  cut: true,
  line: true,
  zoom: 100,
  tx: 0,
  ty: 0,
  px: 0,
  py: 0,
};
export const SAMPLE_THUMBS: Thumb[] = [
  FIRST,
  { ...FIRST, id: "b", layout: "compare", words: "It survived?", marked: "survived?", badge: "", arrow: false },
  { ...FIRST, id: "c", layout: "number", number: "30", words: "days in the dark", marked: "dark", bg: "#d7263d", bg2: "#f46036", back: "blend", badge: "", accent: "#ffe45e" },
];
export const MAX_VERSIONS = 3;
export const VERSION_NAMES = ["A", "B", "C"];

export interface ThumbArt {
  /** The photo as it is. */
  photo: Pic;
  /** The person with nothing behind, cut to size, and the same shape in white. Null while there isn't one. */
  cut: { pic: Pic; shape: Pic } | null;
  back: Pic;
  before: Pic;
  after: Pic;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface ThumbBoxes {
  words: Box | null;
  photo: Box | null;
  /** One box for each line of words. */
  rows: Box[];
  size: number;
  cut: boolean;
}

export const usesPhoto = (l: ThumbLayout) => l === "side" || l === "number";
const bare = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
/** Whether a word gets the second colour. Capitals and commas don't matter. */
export const isMarked = (word: string, marked: string) => {
  const w = bare(word);
  return !!w && marked.split(/\s+/).some((m) => bare(m) === w);
};

/** Where the photo goes. A cut-out stands on the bottom edge; a whole photo fills its half. */
export function photoBox(t: Thumb, w: number, h: number, cut: boolean): Box {
  const middle = (t.flip ? TH_W * 0.26 : TH_W * 0.74) + t.px;
  const z = t.zoom / 100;
  if (cut) {
    const k = Math.min(730 / h, 760 / w) * z;
    return { x: middle - (w * k) / 2, y: TH_H - h * k + 24 + t.py, w: w * k, h: h * k };
  }
  const k = Math.max((TH_W / 2) / w, TH_H / h) * z;
  const half = t.flip ? TH_W * 0.25 : TH_W * 0.75;
  return { x: half + t.px - (w * k) / 2, y: (TH_H - h * k) / 2 + t.py, w: w * k, h: h * k };
}

/** Draws at 1280 × 720 in the context's own scale, and says where things ended up. */
export function drawThumb(x: CanvasRenderingContext2D, t: Thumb, art: ThumbArt): ThumbBoxes {
  const { layout, flip } = t;
  const [W, H] = [TH_W, TH_H];
  const out: ThumbBoxes = { words: null, photo: null, rows: [], size: 0, cut: false };
  const font = (size: number) => {
    x.font = siteFont(700, size);
    return (s: string) => x.measureText(s).width;
  };
  x.save();
  x.beginPath();
  x.rect(0, 0, W, H);
  x.clip();
  x.imageSmoothingQuality = "high";
  x.textBaseline = "alphabetic";
  x.textAlign = "left";

  // Background
  if (layout === "compare") {
    const [l, r] = flip ? [art.after, art.before] : [art.before, art.after];
    cover(x, l, 0, 0, W / 2 + 40, H);
    x.save();
    x.beginPath();
    x.moveTo(W / 2 + 40, 0);
    x.lineTo(W, 0);
    x.lineTo(W, H);
    x.lineTo(W / 2 - 40, H);
    x.clip();
    cover(x, r, W / 2 - 40, 0, W / 2 + 40, H);
    x.restore();
    x.strokeStyle = "#ffffff";
    x.lineWidth = 14;
    x.beginPath();
    x.moveTo(W / 2 + 40, -10);
    x.lineTo(W / 2 - 40, H + 10);
    x.stroke();
  } else {
    x.fillStyle = t.bg;
    if (t.back === "blend") {
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, t.bg);
      g.addColorStop(1, t.bg2);
      x.fillStyle = g;
    }
    x.fillRect(0, 0, W, H);
    if (t.back === "rays") {
      const cx = layout === "big" ? W / 2 : flip ? W * 0.27 : W * 0.73;
      const cy = H * 0.55;
      x.fillStyle = t.bg2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        x.beginPath();
        x.moveTo(cx, cy);
        x.lineTo(cx + 1600 * Math.cos(a), cy + 1600 * Math.sin(a));
        x.lineTo(cx + 1600 * Math.cos(a + 0.224), cy + 1600 * Math.sin(a + 0.224));
        x.fill();
      }
    }
    if (t.back === "photo") {
      cover(x, art.back, 0, 0, W, H);
      x.fillStyle = "rgba(0,0,0,.34)";
      x.fillRect(0, 0, W, H);
    }
  }

  // Photo
  if (usesPhoto(layout)) {
    const cut = t.cut ? art.cut : null;
    const p = cut?.pic ?? art.photo;
    const b = photoBox(t, p.width, p.height, !!cut);
    if (cut) {
      if (t.line) for (let i = 0; i < 24; i++) x.drawImage(cut.shape, b.x + 11 * Math.cos((i * Math.PI) / 12), b.y + 11 * Math.sin((i * Math.PI) / 12), b.w, b.h);
      x.drawImage(p, b.x, b.y, b.w, b.h);
      out.photo = b;
    } else {
      x.save();
      x.beginPath();
      x.rect(flip ? 0 : W / 2, 0, W / 2, H);
      x.clip();
      x.drawImage(p, b.x, b.y, b.w, b.h);
      x.restore();
      out.photo = { x: flip ? 0 : W / 2, y: 0, w: W / 2, h: H };
    }
  }

  // Words
  const left = flip ? W * 0.5 + (t.cut ? 0 : 40) : 60;
  const wide = W * 0.47 - (flip && !t.cut ? 40 : 0);
  const badge = layout === "compare" ? "" : t.badge.trim();
  const box: Box =
    layout === "compare"
      ? { x: 80, y: 345, w: W - 160, h: 180 }
      : layout === "big"
        ? { x: 90, y: badge ? 150 : 110, w: W - 180, h: badge ? 380 : 420 }
        : layout === "number"
          ? { x: left, y: 400, w: wide, h: 250 }
          : { x: left, y: badge ? 180 : 90, w: wide, h: badge ? 450 : 540 };
  const middle = layout === "compare" || layout === "big";
  const largest = (layout === "compare" ? 150 : layout === "number" ? 124 : 190) * (t.size / 100);
  const f = fitText(t.words, { width: box.w, height: box.h, largest, smallest: 28, leading: 1.06 }, font);
  const measure = font(f.size);
  out.size = f.size;
  out.cut = f.cut;
  let y = box.y + (box.h - f.lines.length * f.lead) / 2 + t.ty;
  x.lineJoin = "round";
  const space = measure(" ");
  for (const line of f.lines) {
    const w = measure(line);
    let a = box.x + t.tx + (middle ? (box.w - w) / 2 : 0);
    const base = y + f.size * 0.87;
    out.rows.push({ x: a, y, w, h: f.lead });
    if (t.style === "box") {
      x.fillStyle = "#111111";
      x.beginPath();
      x.roundRect(a - 18, y - 2, w + 36, f.lead - 2, 12);
      x.fill();
    }
    for (const word of line.split(" ")) {
      if (t.style === "outline") {
        x.strokeStyle = "#111111";
        x.lineWidth = f.size * 0.17;
        x.strokeText(word, a, base);
      }
      if (t.style === "shadow") {
        // Shadows ignore the canvas's scale, so they are scaled here.
        const k = x.getTransform().a;
        x.shadowColor = "rgba(0,0,0,.65)";
        x.shadowBlur = 22 * k;
        x.shadowOffsetY = 7 * k;
      }
      x.fillStyle = isMarked(word, t.marked) ? t.accent : t.ink;
      x.fillText(word, a, base);
      x.shadowColor = "transparent";
      x.shadowBlur = 0;
      x.shadowOffsetY = 0;
      a += measure(word) + space;
    }
    y += f.lead;
  }
  if (out.rows.length) {
    const x0 = Math.min(...out.rows.map((r) => r.x));
    out.words = { x: x0, y: out.rows[0].y, w: Math.max(...out.rows.map((r) => r.x + r.w)) - x0, h: f.lines.length * f.lead };
  }

  if (layout === "number" && t.number.trim()) {
    const n = t.number.trim();
    let size = 380;
    while (size > 60 && font(size)(n) > wide) size -= 10;
    const a = left - 12;
    if (t.style === "outline") {
      x.strokeStyle = "#111111";
      x.lineWidth = 40 * (size / 380);
      x.strokeText(n, a, 372);
    }
    x.fillStyle = t.accent;
    x.fillText(n, a, 372);
  }
  if (badge) {
    const m = font(50);
    const said = oneLine(badge, W * 0.42, m);
    const w = m(said) + 52;
    const a = layout === "big" ? (W - w) / 2 : layout === "number" ? (flip ? 40 : W - w - 40) : flip ? W - w - 60 : 60;
    x.fillStyle = t.accent;
    x.beginPath();
    x.roundRect(a, 48, w, 80, 16);
    x.fill();
    x.fillStyle = inkOn(t.accent);
    x.fillText(said, a + 26, 106);
  }
  if (layout === "compare") {
    const m = font(44);
    (flip ? ["After", "Before"] : ["Before", "After"]).forEach((s, i) => {
      const w = m(s) + 44;
      const a = i ? W - 40 - w : 40;
      x.fillStyle = "#111111";
      x.beginPath();
      x.roundRect(a, 36, w, 70, 14);
      x.fill();
      x.fillStyle = "#ffffff";
      x.fillText(s, a + 22, 87);
    });
  }
  if (t.arrow && layout === "side") {
    const d = flip ? -1 : 1;
    const q = W * 0.5 + d * 40;
    const e = W * 0.5 + d * 205;
    x.lineCap = "round";
    for (const [colour, width] of [["#111111", 40], [t.accent, 22]] as const) {
      x.strokeStyle = colour;
      x.lineWidth = width;
      x.beginPath();
      x.moveTo(q - d * 60, 128);
      x.quadraticCurveTo(q + d * 70, 20, e, 150);
      x.stroke();
      x.beginPath();
      x.moveTo(e - d * 66, 132);
      x.lineTo(e, 154);
      x.lineTo(e + d * 6, 78);
      x.stroke();
    }
  }
  x.restore();
  return out;
}

export interface Check {
  ok: boolean;
  text: string;
}
/** How wide a thumbnail is next to another video, in a list. */
const LIST_W = 168;
/** The video length covers this corner when the thumbnail is that small. */
const CLOCK = { x: 930, y: 540 };

export function thumbChecks(t: Thumb, b: ThumbBoxes): Check[] {
  const n = t.words.trim().split(/\s+/).filter(Boolean).length + (t.layout === "number" && t.number.trim() ? 1 : 0);
  const small = (b.size * LIST_W) / TH_W;
  const hidden = b.rows.some((r) => r.x + r.w > CLOCK.x && r.y + r.h > CLOCK.y && r.x < TH_W && r.y < TH_H);
  const outside = b.rows.some((r) => r.x < 0 || r.y < 0 || r.x + r.w > TH_W || r.y + r.h > TH_H);
  const onPhoto = t.back === "photo" || t.layout === "compare";
  const backs = t.back === "plain" ? [t.bg] : [t.bg, t.bg2];
  // An outline, a box or a shadow keeps letters clear of whatever is behind them.
  const clear = t.style === "outline" || t.style === "box" ? contrastRatio(t.ink, "#111111") >= 3 : onPhoto ? t.style === "shadow" && contrastRatio(t.ink, "#555555") >= 3 : Math.min(...backs.map((c) => contrastRatio(t.ink, c))) >= 3;
  const out: Check[] = [];
  out.push(n === 0 ? { ok: true, text: "No words. The picture does the work." } : n <= 5 ? { ok: true, text: `${n} ${n === 1 ? "word" : "words"}. Quick to read.` } : { ok: false, text: `${n} words is a lot. Try 5 or fewer.` });
  if (!b.rows.length) return out;
  out.push(
    b.cut
      ? { ok: false, text: "Some of the words don't fit. Use fewer words." }
      : small >= 11
        ? { ok: true, text: "Big enough next to another video." }
        : { ok: false, text: "Too small next to another video. Use fewer words or a larger size." },
  );
  out.push(clear ? { ok: true, text: "The words stand out from the background." } : { ok: false, text: t.style === "outline" || t.style === "box" ? "Dark words get lost in the black outline or box. Pick a lighter colour." : "The words get lost in the background. Try Outline or Box." });
  out.push(
    outside
      ? { ok: false, text: "Some of the words are off the picture. Move them back in." }
      : hidden
        ? { ok: false, text: "At small sizes the video length covers some of the words. Move them away from the bottom right." }
        : { ok: true, text: "The video length doesn't cover the words, even small." },
  );
  return out;
}
