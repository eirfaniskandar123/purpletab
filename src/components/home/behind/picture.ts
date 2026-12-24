import { ACROSS as N, AFTER, css, INK, mix, noise, out, type Painter, type RGB, type Scene } from "./scene";

/** The logo, for when no folder is open: the L and the square in its corner. */
const LOGO = (() => {
  const cells: number[] = [];
  const box = (x: number, y: number, w: number, h: number) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!((i === x || i === x + w - 1) && (j === y || j === y + h - 1))) cells.push(j * N + i);
  };
  box(2, 2, 6, 22);
  box(2, 18, 22, 6);
  box(12, 3, 11, 11);
  return [...new Set(cells)];
})();

/** A big picture in squares: the sign of the open folder, or the logo. The squares fly from one picture into the next. */
export function picture(s: Scene): Painter {
  const small = s.w < 760;
  const { unit, size } = s;
  // On the same grid as the squares behind it.
  const snap = (v: number) => Math.round(v / size) * size;
  const left = snap(small ? s.w - unit * N - 8 : s.w * 0.955 - unit * N);
  const topAt = snap(small ? s.top - unit * N - 30 : 84);
  const ink = s.dark ? INK.dark : INK.light;
  const pictures = new Map<number, number[]>([[-1, LOGO]]);
  let folder = -1;
  let colour: RGB = ink;
  let from: RGB = ink;
  let began = -1e9;
  let bits = LOGO.map((c) => ({ x: c % N, y: (c / N) | 0, fx: c % N, fy: (c / N) | 0, wait: 0, gone: false }));

  /** Draws a sign small, and takes the squares it covers. */
  const read = async (i: number) => {
    const svg = s.sign(i)?.cloneNode(true) as SVGElement | undefined;
    if (!svg) return;
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", String(N * 4));
    svg.setAttribute("height", String(N * 4));
    svg.setAttribute("color", "#000");
    const img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, N, N);
    const px = g.getImageData(0, 0, N, N).data;
    pictures.set(i, Array.from({ length: N * N }, (_, k) => k).filter((k) => px[k * 4 + 3] > 105));
  };
  const place = (b: (typeof bits)[number], t: number) => {
    const p = out((t - began - b.wait) / 420);
    return [Math.round(b.fx + (b.x - b.fx) * p), Math.round(b.fy + (b.y - b.fy) * p)];
  };
  const go = (t: number) => {
    const to = pictures.get(folder);
    if (!to) return;
    const now = bits.filter((b) => !b.gone).map((b) => place(b, t)).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    const goal = [...to].sort((a, b) => (a % N) + ((a / N) | 0) - (b % N) - ((b / N) | 0));
    const many = Math.max(now.length, goal.length);
    bits = Array.from({ length: many }, (_, i) => {
      const a = now[Math.floor((i * now.length) / many)];
      const g = goal[Math.floor((i * goal.length) / many)];
      // More squares than places: the spare ones go when they land.
      const spare = i > 0 && Math.floor(((i - 1) * goal.length) / many) === Math.floor((i * goal.length) / many);
      return { x: g % N, y: (g / N) | 0, fx: a[0], fy: a[1], wait: noise(i) * 170, gone: spare };
    });
    from = colour;
    colour = folder < 0 ? ink : s.colour(folder);
    began = t + AFTER;
  };
  return {
    box: { x: left, y: topAt, w: unit * N, h: unit * N },
    open(f, t) {
      folder = f;
      if (pictures.has(f)) go(t);
      else {
        const show = () => {
          if (folder !== f) return;
          go(performance.now());
          s.wake();
        };
        read(f).then(show, () => {});
      }
    },
    draw(ctx, t, calm) {
      if (calm) began = -1e9;
      ctx.clearRect(left, topAt, unit * N, unit * N);
      const p = Math.min(1, Math.max(0, (t - began) / 420));
      const c = mix(from, colour, p);
      const rest = small ? 0.05 : 0.075;
      const strong = small ? 0.09 : 0.4;
      const a = folder < 0 ? strong + (rest - strong) * (from === ink ? 1 : p) : from === ink ? rest + (strong - rest) * p : strong;
      const flying = t - began < 620;
      const seen = new Set<number>();
      for (const b of bits) {
        if (b.gone && !flying) continue;
        const [x, y] = place(b, t);
        const cell = y * N + x;
        if (seen.has(cell)) continue;
        seen.add(cell);
        const blink = 0.8 + 0.2 * Math.sin((calm ? 0 : t * 0.0016) + noise(cell) * 6.28);
        ctx.fillStyle = css(c, a * blink);
        ctx.fillRect(left + x * unit, topAt + y * unit, unit - 1, unit - 1);
      }
      return !calm && flying;
    },
  };
}
