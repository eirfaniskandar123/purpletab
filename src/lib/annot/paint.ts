import { kOf, MARK_FONT, type Marks, marksDocument, type Measure, norm, numbersOf, stripHeight, inkOn } from "./annot";

export type Picture = CanvasImageSource & { width: number; height: number };

let ctx: CanvasRenderingContext2D | null = null;
/** Measures mark text with a canvas, in the marks' own font. */
export const canvasMeasure: Measure = (t, px, weight) => {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return [...t].length * px * 0.56;
  ctx.font = `${weight} ${px}px ${MARK_FONT}`;
  return ctx.measureText(t).width;
};

/**
 * The picture as it will be saved, without the drawn marks: hidden areas filled solid, blurred areas
 * turned into coarse blocks, and the notes strip under it when asked for.
 */
export function paintBase(cv: HTMLCanvasElement, img: Picture, m: Marks) {
  const k = kOf(m);
  const bh = stripHeight(m);
  cv.width = m.W;
  cv.height = m.H + bh;
  const x = cv.getContext("2d")!;
  x.clearRect(0, 0, cv.width, cv.height);
  x.drawImage(img, 0, 0, m.W, m.H);
  const base = Math.max(8, Math.round(Math.min(m.W, m.H) / 90));
  for (const s of m.shapes) {
    if (s.t !== "blur") continue;
    const r = norm(s);
    const rx = Math.max(0, Math.round(r.x));
    const ry = Math.max(0, Math.round(r.y));
    const w = Math.min(m.W - rx, Math.round(r.w));
    const h = Math.min(m.H - ry, Math.round(r.h));
    if (w < 1 || h < 1) continue;
    // Blocks at least half the area's height, so letters can't be pieced back together.
    const block = Math.max(base, Math.ceil(Math.min(w, h) / 2));
    const sm = document.createElement("canvas");
    sm.width = Math.max(1, Math.ceil(w / block));
    sm.height = Math.max(1, Math.ceil(h / block));
    sm.getContext("2d")!.drawImage(cv, rx, ry, w, h, 0, 0, sm.width, sm.height);
    x.save();
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = "high";
    x.drawImage(sm, 0, 0, sm.width, sm.height, rx, ry, w, h);
    x.restore();
  }
  for (const s of m.shapes) {
    if (s.t !== "hide") continue;
    const r = norm(s);
    x.fillStyle = "#1f2328";
    x.fillRect(r.x, r.y, r.w, r.h);
  }
  if (bh) {
    x.fillStyle = "#ffffff";
    x.fillRect(0, m.H, m.W, bh);
    x.fillStyle = "#e2e5e9";
    x.fillRect(0, m.H, m.W, Math.max(1, k));
    numbersOf(m).forEach((s, i) => {
      const cy = m.H + (30 + i * 40) * k;
      x.fillStyle = s.c;
      x.beginPath();
      x.arc(28 * k, cy, 13 * k, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = inkOn(s.c);
      x.font = `700 ${15 * k}px ${MARK_FONT}`;
      x.textAlign = "center";
      x.fillText(String(s.n), 28 * k, cy + 5 * k);
      x.textAlign = "left";
      x.fillStyle = "#111111";
      x.font = `400 ${17 * k}px ${MARK_FONT}`;
      let t = (m.notes[s.n] ?? "").replace(/\s+/g, " ").trim();
      const max = m.W - 70 * k;
      if (x.measureText(t).width > max) {
        while (t && x.measureText(`${t}…`).width > max) t = t.slice(0, -1);
        t += "…";
      }
      x.fillText(t, 52 * k, cy + 6 * k);
    });
  }
}

/** The finished picture: the base with the marks drawn on top, as a PNG at full size. */
export async function flatten(img: Picture, m: Marks): Promise<Blob> {
  const cv = document.createElement("canvas");
  paintBase(cv, img, m);
  const url = URL.createObjectURL(new Blob([marksDocument(m, canvasMeasure)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const over = new Image();
    over.src = url;
    await over.decode();
    cv.getContext("2d")!.drawImage(over, 0, 0, cv.width, cv.height);
  } finally {
    URL.revokeObjectURL(url);
  }
  return await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("PNG failed"))), "image/png"));
}

/** A made-up app screen, 1440 × 900, to try the tool on. */
export function sampleScreenshot(): HTMLCanvasElement {
  const W = 1440;
  const H = 900;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const F = (w: number, s: number) => `${w} ${s}px ${MARK_FONT}`;
  const box = (l: number, t: number, w: number, h: number, r: number, fill?: string, stroke?: string) => {
    x.beginPath();
    x.roundRect(l, t, w, h, r);
    if (fill) {
      x.fillStyle = fill;
      x.fill();
    }
    if (stroke) {
      x.strokeStyle = stroke;
      x.lineWidth = 1.5;
      x.stroke();
    }
  };
  const tx = (s: string, l: number, t: number, font: string, col: string, align: CanvasTextAlign = "left") => {
    x.font = font;
    x.fillStyle = col;
    x.textAlign = align;
    x.fillText(s, l, t);
    x.textAlign = "left";
  };
  x.fillStyle = "#f4f5f7";
  x.fillRect(0, 0, W, H);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, W, 64);
  x.fillStyle = "#e4e6ea";
  x.fillRect(0, 64, W, 1);
  box(24, 16, 32, 32, 8, "#2f6fdf");
  tx("F", 40, 39, F(700, 18), "#fff", "center");
  tx("Field app", 68, 39, F(700, 20), "#111");
  ["Notes", "Files", "Shared"].forEach((t, i) => tx(t, 230 + i * 92, 39, F(400, 15), i === 1 ? "#111" : "#5b626d"));
  x.fillStyle = "#2f6fdf";
  x.fillRect(320, 61, 38, 3);
  tx("ana.lim@example.com", W - 76, 39, F(400, 14), "#5b626d", "right");
  x.fillStyle = "#cfd5dd";
  x.beginPath();
  x.arc(W - 44, 32, 16, 0, Math.PI * 2);
  x.fill();
  tx("AL", W - 44, 37, F(700, 12), "#3b414a", "center");
  x.fillStyle = "#fff";
  x.fillRect(0, 65, 240, H - 65);
  x.fillStyle = "#e4e6ea";
  x.fillRect(240, 65, 1, H - 65);
  ["All files", "Recent", "Photos", "Shared with me", "Bin"].forEach((t, i) => {
    if (!i) box(12, 88, 216, 36, 8, "#eef3fd");
    tx(t, 32, 112 + i * 44, F(i ? 400 : 700, 15), i ? "#3b414a" : "#1d4fb8");
  });
  tx("Storage", 24, 790, F(700, 13), "#3b414a");
  box(24, 802, 192, 8, 4, "#e4e6ea");
  box(24, 802, 136, 8, 4, "#2f6fdf");
  tx("7.1 GB of 10 GB used", 24, 832, F(400, 13), "#6b7280");
  tx("Upload files", 288, 132, F(700, 30), "#111");
  tx("Add notes, photos and forms to the North field project.", 288, 162, F(400, 15), "#5b626d");
  box(288, 186, 1104, 52, 10, "#fdecec", "#f3c1c1");
  x.fillStyle = "#c0392b";
  x.beginPath();
  x.arc(314, 212, 9, 0, Math.PI * 2);
  x.fill();
  tx("!", 314, 217, F(700, 13), "#fff", "center");
  tx("Something went wrong (E-1042).", 334, 218, F(400, 15), "#9b1c1c");
  x.setLineDash([10, 8]);
  box(288, 262, 1104, 296, 14, "#fafbfc", "#c4cad3");
  x.setLineDash([]);
  x.strokeStyle = "#8a919c";
  x.lineWidth = 3;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(840, 392);
  x.lineTo(840, 352);
  x.moveTo(824, 368);
  x.lineTo(840, 352);
  x.lineTo(856, 368);
  x.moveTo(816, 400);
  x.lineTo(864, 400);
  x.stroke();
  tx("Drag files here, or browse", 840, 440, F(400, 18), "#3b414a", "center");
  tx("Up to 2 GB per file", 840, 468, F(400, 14), "#8a919c", "center");
  tx("Cancel", 1262, 607, F(400, 14), "#5b626d", "right");
  box(1290, 584, 102, 36, 8, "#e9ebee");
  tx("Upload", 1341, 607, F(400, 14), "#a0a6b0", "center");
  const cols = [288, 880, 1080];
  ["Name", "Size", "Added"].forEach((t, i) => tx(t, cols[i], 668, F(700, 13), "#6b7280"));
  x.fillStyle = "#e4e6ea";
  x.fillRect(288, 680, 1104, 1);
  [
    ["site-plan-v3.pdf", "2481920 bytes", "Today"],
    ["soil-samples.xlsx", "58122 bytes", "Today"],
    ["north-plot.jpg", "3920114 bytes", "Yesterday"],
  ].forEach((r, j) => {
    r.forEach((t, i) => tx(t, cols[i], 712 + j * 44, F(i ? 400 : 700, 15), i ? "#3b414a" : "#111"));
    x.fillStyle = "#eceef1";
    x.fillRect(288, 726 + j * 44, 1104, 1);
  });
  tx("Terms · Privacy", 288, 872, F(400, 12), "#a0a6b0");
  return c;
}

/** The marks that go with the sample screen. */
export const SAMPLE_MARKS: Marks = {
  W: 1440,
  H: 900,
  burn: false,
  shapes: [
    { t: "box", x: 280, y: 178, w: 1120, h: 68, c: "#f25a18", s: "mid" },
    { t: "num", x: 1412, y: 176, n: 2, c: "#f25a18" },
    { t: "arrow", x1: 1150, y1: 520, x2: 1282, y2: 590, c: "#f25a18", s: "mid" },
    { t: "num", x: 1128, y: 506, n: 1, c: "#f25a18" },
    { t: "hide", x: 1214, y: 20, w: 170, h: 26, c: "#111111", s: "mid" },
    { t: "hl", x: 868, y: 690, w: 150, h: 124, c: "#f25a18", s: "mid" },
    { t: "num", x: 1040, y: 676, n: 3, c: "#f25a18" },
  ],
  notes: {
    1: "The Upload button is small and grey, so people miss it after they drop their files.",
    2: "The error only shows a code. Say what went wrong and what to do next.",
    3: "Sizes show in bytes. Show KB or MB instead.",
  },
};
