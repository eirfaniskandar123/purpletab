import { contrastRatio } from "@/lib/design/css";
import { siteFont } from "@/lib/design/samples";
import { hexOf, rgbOf } from "@/lib/design/vision";
import { cover, type Pic } from "./art";
import { type FitText, fitText, linesOf, oneLine } from "./fit";

/** A set of slides that match, for a carousel post. Drawn 1080 wide. */

export type SlideKind = "cover" | "point" | "list" | "quote" | "photo" | "end";
export const KINDS: { value: SlideKind; label: string }[] = [
  { value: "cover", label: "Cover" },
  { value: "point", label: "Point" },
  { value: "list", label: "List" },
  { value: "quote", label: "Quote" },
  { value: "photo", label: "Photo" },
  { value: "end", label: "Last slide" },
];
export interface Slide {
  id: string;
  kind: SlideKind;
  /** The kind was guessed from the text, so it may change as the text does. */
  guessed?: boolean;
  title: string;
  body: string;
  photo: Pic | null;
}
export type SlideShape = "4:5" | "3:4" | "1:1";
export const SLIDE_W = 1080;
export const SLIDE_H: Record<SlideShape, number> = { "4:5": 1350, "3:4": 1440, "1:1": 1080 };
export const MAX_SLIDES = 20;

export type Deco = "wave" | "line" | "circles" | "none";
export interface Look {
  shape: SlideShape;
  bg: string;
  ink: string;
  accent: string;
  deco: Deco;
  numbers: boolean;
  arrow: boolean;
  name: string;
  /** Text size, in %. */
  size: number;
}
export const LOOKS: { name: string; bg: string; ink: string; accent: string }[] = [
  { name: "Leaf", bg: "#12372a", ink: "#ffffff", accent: "#ffd166" },
  { name: "Paper", bg: "#fbf6ec", ink: "#1d1a16", accent: "#d2542a" },
  { name: "Ink", bg: "#14161b", ink: "#ffffff", accent: "#ff6b2c" },
  { name: "Sky", bg: "#dbeafe", ink: "#10244a", accent: "#2563eb" },
  { name: "Berry", bg: "#5b1236", ink: "#ffffff", accent: "#ff9eb8" },
  { name: "Sun", bg: "#ffd84d", ink: "#1f1a05", accent: "#c2310f" },
];

let made = 0;
export const newSlide = (kind: SlideKind, title: string, body: string, more: Partial<Slide> = {}): Slide => ({ id: `s${++made}`, kind, title, body, photo: null, ...more });

export const sampleSlides = (): Slide[] => [
  newSlide("cover", "How to keep a snake plant alive", "Five habits that take two minutes a week"),
  newSlide("point", "Water every two weeks", "Let the soil dry all the way first. Too much water kills more plants than too little."),
  newSlide("point", "Bright, not burning", "Near a window is good. Midday sun through glass scorches the leaves."),
  newSlide("photo", "Give it room", "Repot when the roots reach the bottom."),
  newSlide("list", "Signs it needs help", "- Soft leaves: too wet\n- Wrinkled leaves: too dry\n- Brown tips: dry air"),
  newSlide("quote", "“Mine survived a month of holidays.”", "Aina, Saturday regular"),
  newSlide("end", "Save this for later", "Send it to a friend with a sad plant."),
];

// ---------- All the slides as one text ----------

/** Stands in for a slide without a title, so the slide isn't lost while the text is edited. */
const NO_TITLE = "[no title]";
const tidy = (body: string) =>
  body
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim())
    .join("\n");

export const slideText = (s: { title: string; body: string }) => [s.title.trim() || NO_TITLE, tidy(s.body)].filter(Boolean).join("\n");
export const toText = (slides: Slide[]) => slides.map(slideText).join("\n\n");

/** 0 to 1: how much of two texts is the same at the start and the end. */
function alike(a: string, b: string): number {
  const most = Math.min(a.length, b.length);
  let start = 0;
  while (start < most && a[start] === b[start]) start++;
  let end = 0;
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return (start + end) / Math.max(1, a.length, b.length);
}
const isList = (body: string) => /^\s*[-•*]\s+\S/m.test(body);

/**
 * Slides from a text: an empty line starts a new slide and its first line is the title. Slides that were there before
 * keep their kind and photo, even when others are added, removed or moved around them. `gone` holds slides taken out
 * earlier, so cutting a part and pasting it somewhere else brings its photo back.
 */
export function fromText(text: string, was: Slide[], gone: Slide[] = []): { slides: Slide[]; left: number } {
  const all = text
    .replace(/\r\n?/g, "\n")
    .split(/\n[^\S\n]*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);
  const blocks = all.slice(0, MAX_SLIDES).map((b) => {
    const [title, ...rest] = b.split("\n");
    return { title: title.trim() === NO_TITLE ? "" : title.trim(), body: tidy(rest.join("\n")) };
  });
  if (!blocks.length) blocks.push({ title: "", body: "" });

  const pool = [...was, ...gone];
  const used = new Set<Slide>();
  const from: (Slide | undefined)[] = blocks.map((b, i) => {
    const key = slideText(b);
    // The one in the same place first, so two slides with the same words don't swap.
    const same = [was[i], ...pool].find((s) => s && !used.has(s) && slideText(s) === key);
    if (same) used.add(same);
    return same;
  });
  // What's left was changed by typing: pair it with an old slide from the same gap that still looks like it.
  blocks.forEach((b, i) => {
    if (from[i]) return;
    const before = from.slice(0, i).reduce((m, s) => Math.max(m, s ? was.indexOf(s) : -1), -1);
    const next = from.slice(i + 1).find((s) => s && was.includes(s));
    const to = next ? was.indexOf(next) : was.length;
    const key = slideText(b);
    let best: Slide | undefined;
    let score = 0.4;
    for (const s of was.slice(before + 1, Math.max(before + 1, to))) {
      const k = used.has(s) ? 0 : alike(slideText(s), key);
      if (k > score) [best, score] = [s, k];
    }
    if (best) used.add(best);
    from[i] = best;
  });

  const slides = blocks.map((b, i): Slide => {
    const s = from[i];
    if (!s) return newSlide("point", b.title, b.body, { guessed: true });
    // A point that turns into a list looks like one, unless the kind was picked by hand for these words.
    const kind = s.kind === "point" && isList(b.body) && !isList(s.body) ? "list" : s.kind;
    return s.title === b.title && tidy(s.body) === b.body ? s : { ...s, ...b, kind };
  });
  const picked = (k: SlideKind) => slides.some((s) => !s.guessed && s.kind === k);
  const [cover, end] = [picked("cover"), picked("end")];
  return {
    slides: slides.map((s, i) => {
      if (!s.guessed) return s;
      const kind: SlideKind = i === 0 && !cover ? "cover" : isList(s.body) ? "list" : /^["“«]/.test(s.title) ? "quote" : i === slides.length - 1 && i > 1 && !end ? "end" : "point";
      return kind === s.kind ? s : { ...s, kind };
    }),
    left: all.length - Math.min(all.length, MAX_SLIDES),
  };
}

/** The lines of a list, without their dashes. */
export const listItems = (body: string) =>
  body
    .split("\n")
    .map((l) => l.replace(/^\s*[-•*]\s+/, "").trim())
    .filter(Boolean);

// ---------- Drawing ----------

const mix = (a: string, b: string, q: number) => {
  const y = rgbOf(b);
  return hexOf(rgbOf(a).map((v, i) => v + (y[i] - v) * q));
};
const PAD = 90;

export interface SlideFit {
  size: number;
  rows: number;
  /** Some of the words didn't fit. */
  cut: boolean;
}

export function drawSlide(x: CanvasRenderingContext2D, slides: Slide[], i: number, look: Look): SlideFit {
  const s = slides[i];
  const n = slides.length;
  const W = SLIDE_W;
  const H = SLIDE_H[look.shape];
  const z = look.size / 100;
  const width = W - PAD * 2;
  const soft = mix(look.ink, look.bg, 0.25);
  const tone = mix(look.bg, look.ink, 0.1);
  const at = (weight: number) => (size: number) => {
    x.font = siteFont(weight, size);
    return (t: string) => x.measureText(t).width;
  };
  x.save();
  x.imageSmoothingQuality = "high";
  x.textAlign = "left";
  x.textBaseline = "alphabetic";
  x.fillStyle = look.bg;
  x.fillRect(0, 0, W, H);

  // The drawing runs across every slide, so the edges join when people swipe.
  const from = i * W;
  if (look.deco === "wave") {
    x.fillStyle = tone;
    x.beginPath();
    x.moveTo(0, H);
    for (let a = 0; a <= W; a += 12) x.lineTo(a, H * 0.86 - Math.sin((from + a) / 390) * 62 - Math.sin((from + a) / 910) * 38);
    x.lineTo(W, H);
    x.fill();
  }
  if (look.deco === "line") {
    x.strokeStyle = look.accent;
    x.lineWidth = 10;
    x.beginPath();
    for (let a = -12; a <= W + 12; a += 12) x.lineTo(a, H * 0.865 - Math.sin((from + a) / 300) * 34);
    x.stroke();
  }
  if (look.deco === "circles") {
    x.fillStyle = tone;
    for (let k = -1; k <= n; k++) {
      x.beginPath();
      x.arc((k + 1) * W - from, H * (Math.abs(k) % 2 ? 0.16 : 0.84), 250, 0, Math.PI * 2);
      x.fill();
    }
  }

  let top = look.shape === "1:1" ? 180 : 230;
  let bottom = H - (look.deco === "none" ? 190 : look.shape === "1:1" ? 230 : 270);
  if (look.numbers && n > 1 && s.kind !== "cover") {
    at(600)(34);
    x.fillStyle = look.accent;
    x.fillText(`${i + 1} / ${n}`, PAD, 128);
  }
  if (s.kind === "photo") {
    const h = H * 0.5;
    x.save();
    x.beginPath();
    x.roundRect(PAD, 176, width, h, 36);
    x.clip();
    x.fillStyle = tone;
    x.fillRect(PAD, 176, width, h);
    if (s.photo) cover(x, s.photo, PAD, 176, width, h);
    x.restore();
    top = 176 + h + (look.shape === "1:1" ? 34 : 56);
    bottom = H - 150;
  }
  const room = bottom - top;
  const put = (f: FitText, y: number, colour: string, weight: number) => {
    at(weight)(f.size);
    x.fillStyle = colour;
    for (const l of f.lines) {
      x.fillText(l, PAD, y + f.size * 0.86);
      y += f.lead;
    }
    return y;
  };

  const body = s.body.trim();
  const largest = ({ cover: 142, end: 120, photo: 70, point: 96, list: 96, quote: 96 } as const)[s.kind] * z;
  const title = fitText(s.title, { width, height: room * (s.kind === "list" ? 0.4 : body ? 0.6 : 1), largest, smallest: 30 }, at(700));
  const tall = title.lines.length * title.lead;
  let cut = title.cut;
  if (s.kind === "list") {
    const items = listItems(s.body);
    const gap = tall ? 50 : 0;
    let size = Math.round(54 * z);
    const lay = () => {
      const m = at(500)(size);
      return items.map((t) => linesOf(t, width - 74, m));
    };
    let rows = lay();
    const need = () => rows.reduce((q, r) => q + r.length * size * 1.35 + size * 0.55, 0);
    while (size > 24 && need() > room - tall - gap) {
      size -= 2;
      rows = lay();
    }
    let y = put(title, Math.max(top - 20, top + (room - tall - gap - need()) / 2), look.ink, 700) + gap;
    at(500)(size);
    for (const r of rows) {
      if (y + r.length * size * 1.35 > bottom + size) {
        cut = true;
        break;
      }
      x.fillStyle = look.accent;
      x.beginPath();
      x.arc(PAD + 15, y + size * 0.55, 13 * Math.min(1, size / 40), 0, Math.PI * 2);
      x.fill();
      x.fillStyle = look.ink;
      for (const l of r) {
        x.fillText(l, PAD + 60, y + size * 0.86);
        y += size * 1.35;
      }
      y += size * 0.55;
    }
  } else {
    const gap = body && tall ? 40 : 0;
    const f = body ? fitText(s.body, { width: width * 0.94, height: Math.max(40, room - tall - gap), largest: ({ cover: 46, photo: 40 }[s.kind as string] ?? 50) * z, smallest: 24, leading: 1.42 }, at(400)) : null;
    if (f?.cut) cut = true;
    const high = f ? f.lines.length * f.lead + gap : 0;
    let y = s.kind === "photo" ? top : top + (room - tall - high) / 2;
    if ((s.kind === "cover" || s.kind === "end") && (tall || high)) {
      x.fillStyle = look.accent;
      x.fillRect(PAD, y - 46, 110, 12);
    }
    y = put(title, y, look.ink, 700);
    if (f) put(f, y + gap, s.kind === "quote" ? look.accent : soft, 400);
  }

  if (look.name.trim()) {
    const m = at(600)(34);
    x.fillStyle = look.ink;
    x.fillText(oneLine(look.name.trim(), width - 160, m), PAD, H - 76);
  }
  if (look.arrow && i < n - 1) {
    const y = H - 88;
    const e = W - PAD;
    x.strokeStyle = look.accent;
    x.lineWidth = 9;
    x.lineCap = "round";
    x.lineJoin = "round";
    x.beginPath();
    x.moveTo(e - 100, y);
    x.lineTo(e, y);
    x.moveTo(e - 32, y - 32);
    x.lineTo(e, y);
    x.lineTo(e - 32, y + 32);
    x.stroke();
  }
  x.restore();
  return { size: title.size, rows: title.lines.length, cut };
}

/** Things worth fixing, for the slide on screen and for the set. */
export function slideNotes(slides: Slide[], on: number, look: Look, fit: SlideFit | null): string[] {
  const out: string[] = [];
  if (contrastRatio(look.ink, look.bg) < 4.5) out.push("The words are hard to read on this background. Pick a lighter or darker colour.");
  if (fit?.cut) out.push("Some of the words don't fit on this slide, so the end is cut off. Move them to a new slide.");
  else if (fit && slides[on] && (fit.rows > 5 || fit.size < 48) && look.size >= 90) out.push("This title is long, so it's small. Move some of it to the text.");
  const bare = slides.flatMap((s, i) => (s.kind === "photo" && !s.photo ? [i + 1] : []));
  if (bare.length) out.push(bare.length === 1 ? `Slide ${bare[0]} has no photo yet.` : `Slides ${bare.slice(0, -1).join(", ")} and ${bare.at(-1)} have no photo yet.`);
  return out;
}
