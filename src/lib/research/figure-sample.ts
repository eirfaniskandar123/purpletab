/** Four made-up pictures for Journal figure, each drawn at its own size. The last one is too small on purpose. */

const seeded = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const INK = "#1b1f26";

function make(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, w, h);
  x.scale(w / 800, h / 600);
  draw(x);
  return c;
}

type Tick = [at: number, text: string];
function axes(x: CanvasRenderingContext2D, across: string, up: string, xs: Tick[], ys: Tick[]) {
  x.strokeStyle = INK;
  x.fillStyle = INK;
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(110, 40);
  x.lineTo(110, 500);
  x.lineTo(770, 500);
  x.stroke();
  x.font = "26px Arial, sans-serif";
  x.textAlign = "center";
  for (const [p, t] of xs) {
    x.fillText(t, p, 534);
    x.fillRect(p - 1.5, 500, 3, 9);
  }
  x.textAlign = "right";
  for (const [p, t] of ys) {
    x.fillText(t, 94, p + 9);
    x.fillRect(101, p - 1.5, 9, 3);
  }
  x.textAlign = "center";
  x.font = "28px Arial, sans-serif";
  x.fillText(across, 440, 580);
  x.save();
  x.translate(32, 270);
  x.rotate(-Math.PI / 2);
  x.fillText(up, 0, 0);
  x.restore();
}

function cells(x: CanvasRenderingContext2D) {
  const r = seeded(41);
  x.fillStyle = "#0a0d1c";
  x.fillRect(0, 0, 800, 600);
  x.globalCompositeOperation = "lighter";
  const disc = (size: number, stops: [number, string][], from: number) => {
    const g = x.createRadialGradient(0, 0, from, 0, 0, size);
    for (const [at, colour] of stops) g.addColorStop(at, colour);
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, size, 0, 7);
    x.fill();
  };
  for (let i = 0; i < 46; i++) {
    const [a, b, q, t] = [r() * 800, r() * 600, 34 + r() * 30, r() * 3];
    x.save();
    x.translate(a, b);
    x.rotate(t);
    x.scale(1.5, 0.9);
    disc(q, [[0, "rgba(20,150,90,.15)"], [0.75, "rgba(32,190,110,.5)"], [1, "rgba(20,120,80,0)"]], q * 0.2);
    disc(q * 0.42, [[0, "rgba(110,130,255,.95)"], [1, "rgba(50,60,220,.1)"]], 0);
    x.restore();
  }
  x.globalCompositeOperation = "source-over";
  x.fillStyle = "#fff";
  x.fillRect(620, 548, 140, 9);
  x.font = "26px Arial, sans-serif";
  x.textAlign = "center";
  x.fillText("50 µm", 690, 536);
}

function growth(x: CanvasRenderingContext2D) {
  axes(x, "Days", "Cells (thousands)", [[110, "0"], [275, "2"], [440, "4"], [605, "6"], [770, "8"]], [[500, "0"], [385, "20"], [270, "40"], [155, "60"], [40, "80"]]);
  for (const [colour, k, name, y] of [["#1b9e5a", 1, "Treated", 96], ["#d1382c", 0.52, "Control", 250]] as const) {
    x.strokeStyle = colour;
    x.fillStyle = colour;
    x.lineWidth = 5;
    const points = Array.from({ length: 9 }, (_, d) => [110 + d * 82.5, 486 - (k * 420) / (1 + Math.exp(-(d - 4) * 0.95))]);
    x.beginPath();
    points.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.stroke();
    for (const [a, b] of points) {
      x.beginPath();
      x.arc(a, b, 8, 0, 7);
      x.fill();
    }
    x.font = "26px Arial, sans-serif";
    x.textAlign = "right";
    x.fillText(name, 640, y);
  }
}

function survival(x: CanvasRenderingContext2D) {
  axes(x, "Dose (mg)", "Alive (%)", [[200, "0"], [340, "5"], [480, "10"], [620, "20"]], [[500, "0"], [385, "25"], [270, "50"], [155, "75"], [40, "100"]]);
  const bars = [[200, 0.96, 0.03, "#9aa3b0"], [340, 0.82, 0.05, "#7c9cc9"], [480, 0.55, 0.06, "#4a78b5"], [620, 0.21, 0.05, "#234f8d"]] as const;
  for (const [a, v, e, colour] of bars) {
    const y = 500 - v * 460;
    x.fillStyle = colour;
    x.fillRect(a - 48, y, 96, 500 - y);
    x.strokeStyle = INK;
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(a, y - e * 460);
    x.lineTo(a, y + e * 460);
    for (const s of [-1, 1]) {
      x.moveTo(a - 14, y + s * e * 460);
      x.lineTo(a + 14, y + s * e * 460);
    }
    x.stroke();
  }
}

function speed(x: CanvasRenderingContext2D) {
  const r = seeded(7);
  axes(x, "Size (µm)", "Speed (µm/min)", [[110, "0"], [330, "10"], [550, "20"], [770, "30"]], [[500, "0"], [347, "1"], [193, "2"], [40, "3"]]);
  x.fillStyle = "rgba(124,58,190,.75)";
  for (let i = 0; i < 58; i++) {
    const a = r();
    const y = 455 - a * 330 + (r() - 0.5) * 120;
    x.beginPath();
    x.arc(140 + a * 600, Math.max(60, Math.min(488, y)), 8, 0, 7);
    x.fill();
  }
  x.strokeStyle = INK;
  x.lineWidth = 4;
  x.setLineDash([12, 9]);
  x.beginPath();
  x.moveTo(140, 455);
  x.lineTo(745, 122);
  x.stroke();
  x.setLineDash([]);
}

export const samplePictures = (): [string, HTMLCanvasElement][] => [
  ["cells.png", make(2400, 1800, cells)],
  ["growth.png", make(2000, 1500, growth)],
  ["survival.png", make(2000, 1500, survival)],
  ["screenshot.jpg", make(640, 480, speed)],
];
/** Where the marker starts in the sample: on the 80 of the second picture, as shares of that picture's width. */
export const SAMPLE_MARK: [number, number, number] = [0.1088, 0.038, 0.0233];
