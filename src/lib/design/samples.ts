/** Example pictures for the design tools, drawn on the spot so there is nothing to download. */

type Ctx = CanvasRenderingContext2D;

/** The site's own font, once it has loaded. next/font gives it a generated name, kept in a CSS variable. */
export function siteFont(weight: number, px: number): string {
  const family = typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue("--font-onest").trim();
  return `${weight} ${px}px ${family ? `${family}, ` : ""}system-ui, sans-serif`;
}
export async function siteFontReady(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(siteFont(w, 20), "Ag").catch(() => [])));
}

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!];
}
function box(x: Ctx, colour: string, a: number, b: number, w: number, h: number, r = 0) {
  x.fillStyle = colour;
  x.beginPath();
  x.roundRect(a, b, w, h, r);
  x.fill();
}
function dot(x: Ctx, colour: string, a: number, b: number, r: number) {
  x.fillStyle = colour;
  x.beginPath();
  x.arc(a, b, r, 0, Math.PI * 2);
  x.fill();
}
function words(x: Ctx, text: string, a: number, b: number, px: number, weight: number, colour: string) {
  x.font = siteFont(weight, px);
  x.fillStyle = colour;
  x.fillText(text, a, b);
}
function leaf(x: Ctx, colour: string, a: number, b: number, turn: number, width: number, length: number) {
  x.save();
  x.translate(a, b);
  x.rotate((turn * Math.PI) / 180);
  x.fillStyle = colour;
  x.beginPath();
  x.ellipse(0, -length / 2, width, length / 2, 0, 0, Math.PI * 2);
  x.fill();
  x.restore();
}

const INK = "#12161d";
const SOFT = "#5b626d";

/** A shop page, before and after four small changes. */
export function shopPage(after: boolean): HTMLCanvasElement {
  const [c, x] = canvas(960, 600);
  box(x, "#f3f5f8", 0, 0, 960, 600);
  box(x, "#ffffff", 0, 0, 960, 64);
  words(x, "Corner Plants", 36, 40, 22, 700, INK);
  ["Shop", "Care guide", "Delivery"].forEach((t, i) => words(x, t, 560 + i * 115, 39, 16, 400, SOFT));
  box(x, "#dfeadf", 36, 96, 420, 468, 18);
  x.fillStyle = "#b5623c";
  x.beginPath();
  x.moveTo(176, 400);
  x.lineTo(316, 400);
  x.lineTo(296, 520);
  x.lineTo(196, 520);
  x.fill();
  box(x, "#9c5231", 168, 386, 156, 22);
  [
    [-60, 130],
    [-38, 190],
    [-14, 225],
    [12, 215],
    [36, 180],
    [58, 135],
  ].forEach(([turn, length], i) => leaf(x, i % 2 ? "#2f7d4b" : "#3f9a5f", 246, 388, turn, 20, length));
  if (!after) {
    box(x, "#e5383b", 56, 116, 88, 34, 17);
    words(x, "Sale", 84, 138, 15, 600, "#ffffff");
  }
  words(x, "Snake plant", 500, 150, 36, 700, INK);
  words(x, "Grows in low light. Water it every two weeks.", 500, 186, 17, 400, SOFT);
  words(x, after ? "$24" : "$29", 500, 250, 30, 700, INK);
  words(x, "Pot size", 500, 308, 16, 600, INK);
  ["Small", "Medium", "Large"].forEach((t, i) => {
    box(x, i === 1 ? INK : "#ffffff", 500 + i * 112, 324, 100, 42, 10);
    x.font = siteFont(500, 16);
    words(x, t, 550 + i * 112 - x.measureText(t).width / 2, 351, 16, 500, i === 1 ? "#ffffff" : INK);
  });
  box(x, after ? "#1f7a45" : "#2f6fdf", 500, 402, 324, 54, 12);
  words(x, "Add to basket", 602, 435, 18, 600, "#ffffff");
  words(x, after ? "Free delivery over $40" : "Free delivery over $50", 500, 492, 15, 400, SOFT);
  return c;
}

const STATUS = ["#2e9e4f", "#d9452f", "#c98a14", "#3f6fd8"];
/** A chart and a list that only tell things apart by colour. */
export function statusChart(): HTMLCanvasElement {
  const [c, x] = canvas(960, 600);
  box(x, "#ffffff", 0, 0, 960, 600);
  words(x, "Deliveries this week", 40, 102, 26, 700, INK);
  ["On time", "Late", "Waiting", "Returned"].forEach((t, i) => {
    box(x, STATUS[i], 40 + i * 140, 128, 18, 18, 4);
    words(x, t, 66 + i * 140, 143, 16, 400, "#4a515c");
  });
  [
    [30, 14, 9, 5],
    [38, 9, 12, 4],
    [26, 22, 7, 6],
    [42, 12, 6, 3],
    [35, 17, 13, 7],
  ].forEach((day, i) => {
    let y = 536;
    day.forEach((n, j) => {
      y -= n * 5;
      x.fillStyle = STATUS[j];
      x.fillRect(50 + i * 104, y, 66, n * 5 - 3);
    });
    words(x, ["Mon", "Tue", "Wed", "Thu", "Fri"][i], 66 + i * 104, 566, 16, 400, "#4a515c");
  });
  box(x, "#d8dde4", 40, 536, 520, 1);
  words(x, "Drivers", 620, 196, 18, 600, INK);
  (
    [
      ["Aina", 0],
      ["Daniel", 1],
      ["Mei", 0],
      ["Omar", 2],
      ["Priya", 1],
    ] as [string, number][]
  ).forEach(([name, s], i) => {
    const y = 211 + i * 66;
    x.strokeStyle = "#e6e9ee";
    x.strokeRect(620.5, y + 0.5, 300, 52);
    words(x, name, 638, y + 32, 17, 500, INK);
    dot(x, STATUS[s], 890, y + 26, 11);
  });
  return c;
}

/** Three plants on a table, for the link preview layouts with a picture. */
export function plantPicture(): HTMLCanvasElement {
  const [c, x] = canvas(700, 700);
  const g = x.createLinearGradient(0, 0, 0, 700);
  g.addColorStop(0, "#f6e7c8");
  g.addColorStop(1, "#e9b872");
  x.fillStyle = g;
  x.fillRect(0, 0, 700, 700);
  dot(x, "#fff4d6", 520, 170, 80);
  box(x, "#c4572d", 0, 560, 700, 140);
  [
    [180, 1],
    [370, 1.35],
    [560, 0.9],
  ].forEach(([a, k], n) => {
    [
      [-60, 130],
      [-36, 200],
      [-12, 240],
      [14, 230],
      [38, 190],
      [60, 130],
    ].forEach(([turn, length], i) => leaf(x, (i + n) % 2 ? "#1f6b3f" : "#2f8f57", a, 470, turn, 22 * k, length * k));
    x.fillStyle = ["#12372a", "#fdf6e6", "#8d3a1c"][n];
    x.beginPath();
    x.moveTo(a - 62 * k, 460);
    x.lineTo(a + 62 * k, 460);
    x.lineTo(a + 46 * k, 600);
    x.lineTo(a - 46 * k, 600);
    x.fill();
  });
  return c;
}
