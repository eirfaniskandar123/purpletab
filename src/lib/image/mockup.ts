/**
 * Screenshot mockups: a screenshot inside a simple, generic browser window or phone, on a
 * background. Everything is drawn with canvas paths, so nothing copies a real device.
 */

export type MockFrame = "browser" | "phone" | "plain";

export interface MockupOptions {
  frame: MockFrame;
  dark: boolean;
  /** "none" (transparent), a colour like "#e2e8f0", or a gradient "#a,#b". */
  background: string;
  /** Space around the frame, as a percentage of the frame's longer side. */
  padding: number;
  shadow: boolean;
  /** Shown in the browser's address bar. */
  url: string;
}

/** The longest screenshot side used. Bigger screenshots are scaled down so files stay a sensible size. */
export const MAX_CONTENT = 2000;

export interface MockupLayout {
  W: number;
  H: number;
  frame: { x: number; y: number; w: number; h: number; r: number };
  screen: { x: number; y: number; w: number; h: number; r: number };
  bar: number;
}

export function mockupLayout(iw: number, ih: number, o: Pick<MockupOptions, "frame" | "padding">): MockupLayout {
  const k = Math.min(1, MAX_CONTENT / Math.max(iw, ih));
  const cw = Math.round(iw * k);
  const ch = Math.round(ih * k);
  let fw = cw;
  let fh = ch;
  let sx = 0;
  let sy = 0;
  let r = Math.round(cw * 0.02);
  let sr = r;
  let bar = 0;
  if (o.frame === "browser") {
    bar = Math.max(28, Math.round(cw * 0.045));
    fh = ch + bar;
    sy = bar;
    r = Math.max(8, Math.round(cw * 0.012));
    sr = r;
  } else if (o.frame === "phone") {
    const b = Math.round(cw * 0.045);
    fw = cw + 2 * b;
    fh = ch + 2 * b;
    sx = b;
    sy = b;
    r = Math.round(fw * 0.13);
    sr = Math.round(cw * 0.1);
  }
  const pad = Math.round((Math.max(fw, fh) * o.padding) / 100);
  return {
    W: fw + 2 * pad,
    H: fh + 2 * pad,
    frame: { x: pad, y: pad, w: fw, h: fh, r },
    screen: { x: pad + sx, y: pad + sy, w: cw, h: ch, r: sr },
    bar,
  };
}

type Ctx = CanvasRenderingContext2D;

/** A rounded rectangle path. `corners` picks which corners are round: top, bottom or all. */
function rounded(x: Ctx, a: number, b: number, w: number, h: number, r: number, corners: "all" | "top" | "bottom" = "all") {
  const tr = corners === "bottom" ? 0 : r;
  const br = corners === "top" ? 0 : r;
  x.beginPath();
  x.moveTo(a + tr, b);
  x.arcTo(a + w, b, a + w, b + h, tr);
  x.arcTo(a + w, b + h, a, b + h, br);
  x.arcTo(a, b + h, a, b, br);
  x.arcTo(a, b, a + w, b, tr);
  x.closePath();
}

/** Draw the whole mockup on a canvas that is already layout.W × layout.H. `font` is a CSS font family. */
export function drawMockup(x: Ctx, img: CanvasImageSource, L: MockupLayout, o: MockupOptions, font = "sans-serif") {
  const { W, H, frame: f, screen: s } = L;
  x.clearRect(0, 0, W, H);
  if (o.background !== "none") {
    const [a, b] = o.background.split(",");
    if (b) {
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      x.fillStyle = g;
    } else x.fillStyle = a;
    x.fillRect(0, 0, W, H);
  }

  const body = o.frame === "phone" ? (o.dark ? "#111318" : "#d9dce1") : o.dark ? "#2b2f36" : "#eceef1";
  x.save();
  if (o.shadow) {
    x.shadowColor = "rgba(15, 23, 42, 0.28)";
    x.shadowBlur = Math.round(f.w * 0.05);
    x.shadowOffsetY = Math.round(f.w * 0.02);
  }
  rounded(x, f.x, f.y, f.w, f.h, f.r);
  x.fillStyle = o.frame === "plain" ? (o.dark ? "#1a1d23" : "#ffffff") : body;
  x.fill();
  x.restore();

  if (o.frame === "browser") {
    const bar = L.bar;
    const cy = f.y + bar / 2;
    const dot = bar * 0.13;
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
      x.beginPath();
      x.arc(f.x + bar * 0.55 + i * bar * 0.42, cy, dot, 0, Math.PI * 2);
      x.fillStyle = c;
      x.fill();
    });
    const pw = Math.min(f.w * 0.5, f.w - bar * 4);
    const ph = bar * 0.56;
    if (pw > bar) {
      rounded(x, f.x + (f.w - pw) / 2, cy - ph / 2, pw, ph, ph / 2);
      x.fillStyle = o.dark ? "#1d2026" : "#ffffff";
      x.fill();
      if (o.url) {
        x.font = `500 ${Math.round(bar * 0.3)}px ${font}`;
        x.fillStyle = o.dark ? "#a3a9b3" : "#555c67";
        x.textAlign = "center";
        x.textBaseline = "middle";
        let t = o.url;
        while (t.length > 1 && x.measureText(t).width > pw - ph) t = t.slice(0, -1);
        x.fillText(t === o.url ? t : `${t}…`, f.x + f.w / 2, cy + 1);
      }
    }
  }

  x.save();
  rounded(x, s.x, s.y, s.w, s.h, s.r, o.frame === "browser" ? "bottom" : "all");
  x.clip();
  x.drawImage(img, s.x, s.y, s.w, s.h);
  x.restore();

  if (o.frame === "phone") {
    // A small camera hole, centred at the top of the screen.
    x.beginPath();
    x.arc(s.x + s.w / 2, s.y + s.w * 0.04, s.w * 0.018, 0, Math.PI * 2);
    x.fillStyle = "#0b0c0f";
    x.fill();
  }
}
