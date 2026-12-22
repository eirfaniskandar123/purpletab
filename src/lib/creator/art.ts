import { contrastRatio } from "@/lib/design/css";
import { siteFont } from "@/lib/design/samples";
import { hexOf } from "@/lib/design/vision";
import { fitText } from "./fit";

/** Sample pictures for the creator tools, drawn on the spot so there is nothing to download. No real people or photos. */

type Ctx = CanvasRenderingContext2D;
/** What can be drawn: a canvas, a bitmap or a loaded picture. */
export type Pic = HTMLCanvasElement | ImageBitmap;

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Fills a box with a picture. `px` and `py` (0 to 1) say which part stays when some of it is cut off. */
export function cover(x: Ctx, p: Pic, a: number, b: number, w: number, h: number, px = 0.5, py = 0.5) {
  const k = Math.max(w / p.width, h / p.height);
  const sw = w / k;
  const sh = h / k;
  x.drawImage(p, (p.width - sw) * px, (p.height - sh) * py, sw, sh, a, b, w, h);
}

/** A copy no larger than `side` on its longest side. The same canvas if it's small enough already. */
export function atMost(c: HTMLCanvasElement, side: number): HTMLCanvasElement {
  const k = side / Math.max(c.width, c.height);
  if (k >= 1) return c;
  const o = canvas(c.width * k, c.height * k);
  const x = o.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(c, 0, 0, o.width, o.height);
  return o;
}

/** Black or white, whichever reads better on a colour. */
export const inkOn = (bg: string) => (contrastRatio("#ffffff", bg) >= 3 ? "#ffffff" : "#111111");

/** The average colour of a picture. */
export function averageColour(p: Pic): string {
  const c = canvas(16, 16);
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.imageSmoothingQuality = "high";
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, 16, 16);
  x.drawImage(p, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k];
  return hexOf(sum.map((v) => v / 256));
}

export function plant(x: Ctx, cx: number, cy: number, k: number, pot = "#c4572d", greens = ["#1f6b3f", "#2f8f57"]) {
  for (let i = 0; i < 6; i++) {
    const turn = -62 + (124 * i) / 5;
    const length = (1 - Math.abs(turn) / 150) * 240 * k;
    x.save();
    x.translate(cx, cy + 6 * k);
    x.rotate((turn * Math.PI) / 180);
    x.fillStyle = greens[i % greens.length];
    x.beginPath();
    x.ellipse(0, -length / 2, 24 * k, length / 2, 0, 0, Math.PI * 2);
    x.fill();
    x.restore();
  }
  x.fillStyle = pot;
  x.beginPath();
  x.moveTo(cx - 70 * k, cy);
  x.lineTo(cx + 70 * k, cy);
  x.lineTo(cx + 50 * k, cy + 130 * k);
  x.lineTo(cx - 50 * k, cy + 130 * k);
  x.fill();
  x.fillStyle = "rgba(0,0,0,.14)";
  x.fillRect(cx - 70 * k, cy, 140 * k, 16 * k);
}

function sky(x: Ctx, W: number, H: number, top: string, bottom: string) {
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
}
function disc(x: Ctx, colour: string, cx: number, cy: number, r: number) {
  x.fillStyle = colour;
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fill();
}

type Draw = (x: Ctx, W: number, H: number, p: string[]) => void;
const SCENES = {
  plant(x, W, H, p) {
    sky(x, W, H, p[0], p[1]);
    x.fillStyle = p[2];
    x.fillRect(0, H * 0.78, W, H * 0.22);
    plant(x, W / 2, H * 0.62, W / 420, p[3]);
  },
  sun(x, W, H, p) {
    sky(x, W, H, p[0], p[1]);
    disc(x, p[2], W * 0.68, H * 0.3, W * 0.13);
    [0.62, 0.74, 0.86].forEach((y, i) => {
      x.fillStyle = p[3 + i];
      x.beginPath();
      x.moveTo(0, H);
      x.lineTo(0, H * (y + 0.05));
      x.bezierCurveTo(W * 0.3, H * (y - 0.12 + i * 0.06), W * 0.6, H * (y + 0.12 - i * 0.05), W, H * (y - 0.03));
      x.lineTo(W, H);
      x.fill();
    });
  },
  cup(x, W, H, p) {
    x.fillStyle = p[0];
    x.fillRect(0, 0, W, H);
    disc(x, p[1], W / 2, H / 2, W * 0.4);
    disc(x, p[2], W / 2, H / 2, W * 0.27);
    x.fillRect(W * 0.72, H / 2 - W * 0.045, W * 0.15, W * 0.09);
    disc(x, p[3], W / 2, H / 2, W * 0.225);
    x.strokeStyle = p[4];
    x.lineWidth = W * 0.02;
    x.beginPath();
    x.arc(W / 2, H / 2, W * 0.12, 0.4, 4.6);
    x.stroke();
  },
  shelf(x, W, H, p) {
    x.fillStyle = p[0];
    x.fillRect(0, 0, W, H);
    [0.36, 0.7].forEach((y, r) => {
      x.fillStyle = p[1];
      x.fillRect(W * 0.08, H * y, W * 0.84, H * 0.022);
      [0.25, 0.5, 0.75].forEach((q, i) => plant(x, W * q, H * y - W * 0.165, (W / 1000) * (i === r ? 1.1 : 0.9) * 1.15, p[2 + ((i + r) % 3)]));
    });
  },
  leaf(x, W, H, p) {
    x.fillStyle = p[0];
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) {
      x.save();
      x.translate(W * (0.02 + i * 0.16), H * (0.98 - (i % 2) * 0.12));
      x.rotate(((i - 3) * 9 * Math.PI) / 180);
      x.fillStyle = p[1 + (i % 3)];
      x.beginPath();
      x.ellipse(0, -H * 0.36, W * 0.09, H * 0.42, 0, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = "rgba(255,255,255,.25)";
      x.lineWidth = W * 0.006;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -H * 0.74);
      x.stroke();
      x.restore();
    }
  },
  words(x, W, H, p) {
    x.fillStyle = p[0];
    x.fillRect(0, 0, W, H);
    x.fillStyle = p[1];
    const at = (size: number) => {
      x.font = siteFont(700, size);
      return (t: string) => x.measureText(t).width;
    };
    const f = fitText(p[2], { width: W * 0.72, height: H * 0.6, largest: W * 0.15 }, at);
    at(f.size);
    f.lines.forEach((l, i) => x.fillText(l, W * 0.14, H * 0.5 - (f.lines.length * f.lead) / 2 + f.size * 0.86 + i * f.lead));
    x.fillRect(W * 0.14, H * 0.84, W * 0.14, W * 0.014);
  },
  arch(x, W, H, p) {
    x.fillStyle = p[0];
    x.fillRect(0, 0, W, H);
    x.fillStyle = p[1];
    x.beginPath();
    x.roundRect(W * 0.2, H * 0.14, W * 0.6, H * 0.9, W * 0.3);
    x.fill();
    plant(x, W / 2, H * 0.7, W / 480, p[2], [p[3], p[4]]);
  },
} satisfies Record<string, Draw>;
export type SceneName = keyof typeof SCENES;

export function scene(name: SceneName, colours: string[], w = 1080, h = 1350): HTMLCanvasElement {
  const c = canvas(w, h);
  SCENES[name](c.getContext("2d")!, w, h, colours);
  return c;
}

/** The two halves of the sample before and after thumbnail. */
export function beforeAfter(): [HTMLCanvasElement, HTMLCanvasElement] {
  const half = (wall: string, table: string, y: number, k: number, pot: string, greens?: string[]) => {
    const c = canvas(1280, 1440);
    const x = c.getContext("2d")!;
    x.scale(2, 2);
    x.fillStyle = wall;
    x.fillRect(0, 0, 640, 720);
    x.fillStyle = table;
    x.fillRect(0, 590, 640, 130);
    plant(x, 320, y, k, pot, greens);
    return c;
  };
  return [half("#8c8f98", "#70737c", 470, 0.95, "#7d5a48", ["#8a7a45", "#a08e55"]), half("#ffe7a8", "#f4c86a", 450, 1.75, "#c4572d")];
}

/** A drawn person holding a plant, with nothing behind, as if cut out of a photo. */
export function person(side = 1400): HTMLCanvasElement {
  const c = canvas(side, side);
  const x = c.getContext("2d")!;
  x.scale(side / 700, side / 700);
  const oval = (cx: number, cy: number, rx: number, ry: number, colour: string, turn = 0) => {
    x.fillStyle = colour;
    x.beginPath();
    x.ellipse(cx, cy, rx, ry, turn, 0, Math.PI * 2);
    x.fill();
  };
  const block = (colour: string, a: number, b: number, w: number, h: number, r: number) => {
    x.fillStyle = colour;
    x.beginPath();
    x.roundRect(a, b, w, h, r);
    x.fill();
  };
  const [hair, skin, shade] = ["#2b1c17", "#dda079", "#c98a63"];
  oval(350, 262, 158, 178, hair);
  block(hair, 196, 262, 308, 190, 60);
  x.fillStyle = "#f2b705";
  x.beginPath();
  x.moveTo(70, 700);
  x.bezierCurveTo(80, 520, 190, 486, 292, 470);
  x.lineTo(408, 470);
  x.bezierCurveTo(510, 486, 620, 520, 630, 700);
  x.fill();
  block(shade, 300, 380, 100, 116, 34);
  oval(350, 486, 58, 34, shade);
  oval(350, 282, 118, 142, skin);
  for (const a of [232, 468]) oval(a, 292, 20, 30, skin);
  x.fillStyle = hair;
  x.beginPath();
  x.moveTo(226, 262);
  x.bezierCurveTo(226, 120, 474, 120, 474, 262);
  x.bezierCurveTo(440, 206, 400, 190, 330, 196);
  x.bezierCurveTo(280, 202, 250, 220, 226, 262);
  x.fill();
  for (const a of [302, 398]) {
    oval(a, 280, 26, 28, "#ffffff");
    oval(a - 2, 282, 12, 13, "#22150f");
    oval(a + 2, 277, 4, 4, "#ffffff");
  }
  x.strokeStyle = hair;
  x.lineWidth = 9;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(272, 236);
  x.quadraticCurveTo(300, 218, 328, 232);
  x.moveTo(372, 232);
  x.quadraticCurveTo(400, 218, 428, 236);
  x.stroke();
  oval(350, 324, 13, 9, shade);
  oval(350, 376, 32, 34, "#6d1f1c");
  oval(350, 393, 20, 13, "#d9605a");
  block("#ffffff", 328, 346, 44, 12, 5);
  plant(x, 560, 520, 0.95);
  oval(505, 600, 34, 26, skin, -0.4);
  oval(612, 604, 34, 26, skin, 0.4);
  return c;
}
