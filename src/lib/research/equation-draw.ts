/**
 * Equation editor in the browser. MathJax turns LaTeX into a picture, and MathLive is the box people type in.
 * Both come from this site, and only when someone opens the tool.
 */
import { pngWithDpi } from "@/lib/image/dpi";
import { definesOwn, EDGE, pixelsOf, sayWhy, standardTex, tooBig } from "./equation";
import { MATHJAX, MATHLIVE } from "./math-assets";

interface MathJaxApi {
  startup: { promise: Promise<unknown> };
  texReset: () => void;
  tex2svgPromise: (tex: string, o: { display: boolean }) => Promise<HTMLElement>;
  tex2mmlPromise: (tex: string, o: { display: boolean }) => Promise<string>;
}
const mj = () => (window as unknown as { MathJax: MathJaxApi }).MathJax;

const add = <T extends HTMLScriptElement | HTMLLinkElement>(el: T) =>
  new Promise<void>((ok, no) => {
    el.onload = () => ok();
    el.onerror = () => {
      el.remove();
      no(new Error("A file didn’t load"));
    };
    document.head.append(el);
  });

/** True after one of MathJax's files didn't arrive. MathJax won't ask for it again, so it has to start afresh. */
let broken = false;
const listen = () =>
  window.addEventListener(
    "error",
    (e) => {
      if (e.target instanceof HTMLScriptElement && e.target.src.includes(MATHJAX)) broken = true;
    },
    true,
  );
let listening = false;

async function loadPictures() {
  if (!listening) listen();
  listening = true;
  broken = false;
  (window as unknown as { MathJax: unknown }).MathJax = {
    loader: { load: ["core", "input/tex", "output/svg"], paths: { mathjax: MATHJAX, font: `${MATHJAX}/font`, "mathjax-newcm": `${MATHJAX}/font` } },
    startup: { typeset: false },
    tex: {
      // An unknown command is a mistake to show, not red text in the picture. Extensions can't be added from the LaTeX.
      packages: { "[-]": ["require", "noundefined"] },
      // Links have no place in a picture, and the others look for letter shapes on another site.
      autoload: { html: [], mhchem: [], bbm: [], bboldx: [], dsfont: [] },
    },
    svg: { fontCache: "none", fontPath: `${MATHJAX}/font` },
  };
  await add(Object.assign(document.createElement("script"), { src: `${MATHJAX}/startup.js` }));
  await mj().startup.promise;
}
async function loadBox() {
  const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: `${MATHLIVE}/fonts.css` });
  const [{ MathfieldElement }] = await Promise.all([import("mathlive"), add(link)]);
  // The style sheet above has the fonts, so only the ones an equation uses are loaded.
  MathfieldElement.fontsDirectory = null;
  MathfieldElement.soundsDirectory = null;
  return MathfieldElement;
}

let ready: ReturnType<typeof both> | null = null;
const both = async () => (await Promise.all([loadBox(), loadPictures()]))[0];
/** Loads both once. After a failure it can be tried again. */
export function loadMath() {
  ready ??= both().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Styles MathJax keeps on the page. In a file they have to be on the lines themselves. */
function ownStyles(svg: SVGSVGElement) {
  for (const l of svg.querySelectorAll("line[data-line], rect[data-frame]")) {
    l.setAttribute("stroke-width", "70");
    l.setAttribute("fill", "none");
    if (l.classList.contains("mjx-dashed")) l.setAttribute("stroke-dasharray", "140");
    if (l.classList.contains("mjx-dotted")) {
      l.setAttribute("stroke-linecap", "round");
      l.setAttribute("stroke-dasharray", "0,140");
    }
  }
  for (const s of svg.querySelectorAll("svg")) s.setAttribute("overflow", "visible");
  for (const e of [svg, ...svg.querySelectorAll("*")]) for (const { name } of [...e.attributes]) if (/^(data-|class$|role$|focusable$|aria-)/.test(name)) e.removeAttribute(name);
}

/** A file didn't arrive. The LaTeX may be fine. */
export class LostError extends Error {
  constructor() {
    super("Some letters or signs didn’t load. Check your connection.");
  }
}
let restart: Promise<void> | null = null;
const startAgain = () => (restart ??= loadPictures().finally(() => (restart = null)));

export interface Drawing {
  /** The drawing without a size. Its units are thousandths of the letter size. */
  svg: SVGSVGElement;
  box: [x: number, y: number, w: number, h: number];
}
const drawn = new Map<string, Promise<Drawing>>();

async function make(tex: string): Promise<Drawing> {
  const own = definesOwn(tex);
  if (own) throw new Error(own);
  // Once more after a file got lost, and then it's up to the person.
  for (let left = 1; ; left--) {
    try {
      if (broken || restart) await startAgain();
      return await attempt(tex);
    } catch (e) {
      if (!broken) throw e;
      if (!left) throw new LostError();
    }
  }
}
async function attempt(tex: string): Promise<Drawing> {
  // Labels and numbers of the equation before are forgotten.
  mj().texReset();
  let node: HTMLElement;
  try {
    node = await mj().tex2svgPromise(standardTex(tex), { display: true });
  } catch (e) {
    throw new Error(sayWhy(String(e)));
  }
  const wrong = node.querySelector("[data-mjx-error]")?.getAttribute("data-mjx-error");
  if (wrong) throw new Error(sayWhy(wrong));
  const svg = node.querySelector("svg")!;
  const box = svg.getAttribute("viewBox")?.split(" ").map(Number) as Drawing["box"] | undefined;
  if (!box || box.length !== 4 || !(box[2] > 0) || !(box[3] > 0)) throw new Error(/\\tag/.test(tex) ? "Numbers from \\tag don’t work here. Add the number in your document." : "There is nothing to draw in this LaTeX.");
  ownStyles(svg);
  svg.removeAttribute("style");
  return { svg, box };
}
/** Draws an equation. An error's message says what to fix. */
export function draw(tex: string): Promise<Drawing> {
  let d = drawn.get(tex);
  if (!d) {
    if (drawn.size > 300) drawn.clear();
    d = make(tex);
    drawn.set(tex, d);
    d.catch(() => drawn.delete(tex));
  }
  return d;
}

export interface EquationLook {
  /** Letter size, in points. */
  pt: number;
  ink: string;
  white: boolean;
}
/** Width and height in points, without the edge. */
export const sizeOf = (d: Drawing, pt: number): [number, number] => [(d.box[2] / 1000) * pt, (d.box[3] / 1000) * pt];

/** The equation as an SVG file, with its colour written out, so programs that don't know the page's colour get it right. */
export function svgFile(d: Drawing, look: EquationLook): string {
  const [w, h] = sizeOf(d, look.pt).map((v) => v + EDGE * 2);
  const edge = (EDGE / look.pt) * 1000;
  const [x, y, bw, bh] = d.box;
  const svg = d.svg.cloneNode(true) as SVGSVGElement;
  const at = [x - edge, y - edge, bw + edge * 2, bh + edge * 2].map((v) => +v.toFixed(2));
  svg.setAttribute("viewBox", at.join(" "));
  svg.setAttribute("width", `${+w.toFixed(3)}pt`);
  svg.setAttribute("height", `${+h.toFixed(3)}pt`);
  if (look.white) {
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({ x: at[0], y: at[1], width: at[2], height: at[3], fill: "#ffffff" })) r.setAttribute(k, String(v));
    svg.prepend(r);
  }
  return new XMLSerializer().serializeToString(svg).replaceAll('"currentColor"', `"${look.ink}"`);
}

export async function pngFile(d: Drawing, look: EquationLook, dpi: number): Promise<Blob> {
  const [w, h] = sizeOf(d, look.pt).map((v) => pixelsOf(v, dpi));
  if (tooBig(w, h)) throw new Error("This picture is too large. Pick a lower sharpness or smaller letters.");
  const url = URL.createObjectURL(new Blob([svgFile(d, look).replace(/ width="[^"]*pt" height="[^"]*pt"/, ` width="${w}" height="${h}"`)], { type: "image/svg+xml" }));
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")!.drawImage(im, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
    if (!blob) throw new Error("The picture couldn’t be made. Pick a lower sharpness.");
    return await pngWithDpi(blob, dpi);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function mathMl(tex: string): Promise<string> {
  mj().texReset();
  return (await mj().tex2mmlPromise(standardTex(tex), { display: true })).replace(/ data-[\w-]+="[^"]*"/g, "");
}
