import { css, INK, mix, type Painter, type Scene } from "./scene";

const MOST = 9;

/** The outlines of more folders, one behind another. Their tabs drift, and line up behind the folder that opens. */
export function lines(s: Scene): Painter {
  const small = s.w < 760;
  const tab = small ? 84 : 128;
  const high = small ? 20 : 27;
  const step = small ? 27 : 38;
  // How far up it goes. On phones the text is as wide as the screen, so the lines stop below it.
  const heights = Array.from({ length: MOST }, (_, k) => step * 0.955 ** k);
  const limit = s.w < 1180 ? s.top - s.text - 4 : 1e9;
  let reach = high;
  let many = 0;
  while (many < MOST && reach + heights[many] <= limit) reach += heights[many++];
  let now = -1;
  let last = -1;
  let from = 0;
  let was = 0;
  const rows = Array.from({ length: many }, (_, k) => ({ x: -1, heat: 0, home: ((k * 0.382 + 0.12) % 0.84) * s.w }));
  const start = Math.max(0, Math.floor(s.top - reach));
  return {
    box: { x: 0, y: start, w: s.w, h: s.top - start },
    nap: 60,
    open(folder, t) {
      if (folder >= 0) last = folder;
      now = folder;
      from = t;
    },
    draw(ctx, t, calm) {
      const dt = Math.min(60, t - was) / 16.7;
      was = t;
      const ink = s.dark ? INK.dark : INK.light;
      ctx.clearRect(0, start, s.w, s.top - start);
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      let y = s.top + 6;
      rows.forEach((r, k) => {
        y -= heights[k];
        const goal = now < 0 ? r.home + Math.sin(t * 0.00022 + k * 1.7) * s.w * 0.03 : s.at(now).x - tab / 2 + (k + 1) * (now > 5 ? -9 : 9);
        const wait = calm || t - from > k * 26;
        if (r.x < 0 || calm) r.x = goal;
        else if (wait) r.x += (goal - r.x) * (1 - 0.86 ** dt);
        const warm = now < 0 ? 0 : 1;
        r.heat = calm ? warm : wait ? r.heat + (warm - r.heat) * (1 - 0.88 ** dt) : r.heat;
        const x = Math.min(Math.max(r.x, 14), s.w - tab - 24);
        const fade = 1 - k / (many + 1);
        const base = s.dark ? 0.26 : 0.24;
        ctx.strokeStyle = css(last < 0 ? ink : mix(ink, s.colour(last), r.heat), fade * (base + r.heat * 0.42));
        const inset = (k + 1) * (small ? 3 : 7);
        ctx.beginPath();
        ctx.moveTo(inset, s.top);
        ctx.lineTo(inset, y + 8);
        ctx.quadraticCurveTo(inset, y, inset + 8, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y - high + 7);
        ctx.quadraticCurveTo(x, y - high, x + 7, y - high);
        ctx.lineTo(x + tab - 14, y - high);
        ctx.lineTo(x + tab, y);
        ctx.lineTo(s.w - inset - 8, y);
        ctx.quadraticCurveTo(s.w - inset, y, s.w - inset, y + 8);
        ctx.lineTo(s.w - inset, s.top);
        ctx.stroke();
      });
      return !calm && t - from < 1600;
    },
  };
}
