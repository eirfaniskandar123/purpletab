/**
 * Safe zones: the parts of a vertical video or post the app covers with its buttons and caption.
 * Sizes are in pixels on a 1080-wide frame. They come from public guides, which differ a little, so the page says "about".
 * The app's buttons are drawn as plain grey shapes: no logos and no copy of any app's screen.
 */

export type Margins = [top: number, bottom: number, left: number, right: number];

/** A shape standing in for the app's buttons and text, in % of the frame: [kind, x, y, width, height]. */
export type Shape = ["dot" | "line", number, number, number, number];

export interface ZonePreset {
  id: string;
  name: string;
  width: number;
  height: number;
  margins: Margins;
  note: string;
  /** A feed post: only the sides are cut, by the 3:4 profile grid. */
  feed?: boolean;
  shapes: Shape[];
}

const SIDE: Shape[] = [0, 1, 2, 3].map((i) => ["dot", 88, 58 + i * 8, 6.5, 0]);
const BOTTOM = (y: number): Shape[] => [
  ["dot", 4, y, 6.5, 0],
  ["line", 4, y + 4.6, 48, 1.5],
  ["line", 4, y + 7.6, 62, 1.3],
  ["line", 4, y + 10.4, 38, 1.3],
];

export const ZONE_PRESETS: ZonePreset[] = [
  {
    id: "all",
    name: "All short video apps",
    width: 1080,
    height: 1920,
    margins: [260, 260, 90, 90],
    note: "The middle 900 × 1400 shows on TikTok, Reels and Shorts alike. The safest choice if you post everywhere.",
    shapes: [...SIDE, ...BOTTOM(82), ["line", 36, 3, 12, 1.2], ["line", 52, 3, 12, 1.2]],
  },
  {
    id: "tiktok",
    name: "TikTok",
    width: 1080,
    height: 1920,
    margins: [108, 320, 60, 120],
    note: "The bottom holds your name and caption, and the right side the like, comment and share buttons.",
    shapes: [...SIDE, ...BOTTOM(82), ["line", 36, 3, 12, 1.2], ["line", 52, 3, 12, 1.2]],
  },
  {
    id: "reels",
    name: "Instagram Reels",
    width: 1080,
    height: 1920,
    margins: [210, 310, 60, 84],
    note: "Reels covers a little more at the top. Ads need more room: Meta's guide keeps 14% at the top, 35% at the bottom and 6% at the sides clear.",
    shapes: [...SIDE.map((s): Shape => ["dot", 89, s[2] + 2, 5.5, 0]), ...BOTTOM(83), ["line", 4, 3, 22, 1.6], ["dot", 88, 2.4, 6, 0]],
  },
  {
    id: "shorts",
    name: "YouTube Shorts",
    width: 1080,
    height: 1920,
    margins: [120, 300, 48, 96],
    note: "Shorts puts the channel name and a subscribe button at the bottom.",
    shapes: [...SIDE.map((s): Shape => ["dot", 88, s[2] - 2, 6.5, 0]), ...BOTTOM(83), ["line", 40, 84.3, 16, 2.4], ["line", 4, 3, 10, 1.6], ["line", 80, 3, 14, 1.6]],
  },
  {
    id: "stories",
    name: "Stories",
    width: 1080,
    height: 1920,
    margins: [250, 250, 64, 64],
    note: "Keep about 250 pixels clear at the top and bottom for the profile bar and the reply box.",
    shapes: [
      ["line", 4, 2, 92, 0.5],
      ["dot", 4, 4.4, 7, 0],
      ["line", 13, 5.6, 26, 1.4],
      ["line", 4, 93, 70, 4],
      ["dot", 80, 93, 7, 0],
      ["dot", 89, 93, 7, 0],
    ],
  },
  {
    id: "feed",
    name: "Feed post 4:5",
    width: 1080,
    height: 1350,
    margins: [0, 0, 34, 34],
    feed: true,
    note: "A 1080 × 1350 post. The profile grid shows it at 3:4, so about 34 pixels go from each side.",
    shapes: [],
  },
];

/** Largest allowed value for each edge, so the safe area never closes up. */
export function clampMargins(m: Margins, p: ZonePreset): Margins {
  const v = (x: number, max: number) => Math.max(0, Math.min(max, Math.round(Number.isFinite(x) ? x : 0)));
  const [t, b, l, r] = m;
  const top = v(t, p.height - 100);
  const left = v(l, p.width - 100);
  return [top, v(b, p.height - 100 - top), left, v(r, p.width - 100 - left)];
}

/** Draw the guide: red over the covered edges, a yellow line round the safe area, and the grey shapes. Transparent elsewhere. */
export function drawGuide(ctx: CanvasRenderingContext2D, p: ZonePreset, m: Margins, shapes: boolean) {
  const W = p.width;
  const H = p.height;
  const [t, b, l, r] = m;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255, 64, 64, 0.32)";
  if (p.feed) {
    ctx.fillRect(0, 0, l, H);
    ctx.fillRect(W - r, 0, r, H);
  } else {
    ctx.fillRect(0, 0, W, t);
    ctx.fillRect(0, H - b, W, b);
    ctx.fillRect(0, t, l, H - t - b);
    ctx.fillRect(W - r, t, r, H - t - b);
  }
  ctx.strokeStyle = "#ffd43b";
  ctx.lineWidth = 6;
  ctx.strokeRect(l + 3, t + 3, W - l - r - 6, H - t - b - 6);
  if (!shapes) return;
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  for (const [kind, x, y, w, h] of p.shapes) {
    const px = (x / 100) * W;
    const py = (y / 100) * H;
    const pw = (w / 100) * W;
    ctx.beginPath();
    if (kind === "dot") ctx.arc(px + pw / 2, py + pw / 2, pw / 2, 0, Math.PI * 2);
    else ctx.roundRect(px, py, pw, (h / 100) * H, 12);
    ctx.fill();
  }
}
