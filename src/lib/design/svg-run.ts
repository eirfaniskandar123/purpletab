import { normalizeSvg } from "@/lib/image/decode";
import { pixelGaps } from "@/lib/image/compare";
import type { SvgOptions } from "./svg-config";

/**
 * SVGO runs in a worker, one file at a time. A file that takes too long is stopped, so a strange one can't freeze the
 * page. The limit starts once SVGO itself has loaded.
 */
const LIMIT = 15_000;

let worker: Promise<Worker> | null = null;
let queue: Promise<unknown> = Promise.resolve();
let nextId = 1;

function start(): Promise<Worker> {
  worker ??= new Promise<Worker>((resolve, reject) => {
    const w = new Worker(new URL("../workers/svgo.worker.ts", import.meta.url), { type: "module" });
    const ready = () => {
      w.removeEventListener("message", ready);
      resolve(w);
    };
    w.addEventListener("message", ready);
    w.addEventListener("error", () => {
      worker = null;
      reject(new Error("worker"));
    });
  });
  return worker;
}

async function run(text: string, options: SvgOptions): Promise<string | null> {
  const w = await start();
  const id = nextId++;
  return new Promise((resolve) => {
    const done = (svg: string | null) => {
      clearTimeout(timer);
      w.removeEventListener("message", onMessage);
      resolve(svg);
    };
    const onMessage = (e: MessageEvent<{ id: number; ok: boolean; svg?: string }>) => {
      if (e.data.id === id) done(e.data.ok ? (e.data.svg ?? null) : null);
    };
    const timer = setTimeout(() => {
      w.terminate();
      worker = null;
      done(null);
    }, LIMIT);
    w.addEventListener("message", onMessage);
    w.postMessage({ id, text, options });
  });
}

/** The smaller SVG, or null if SVGO couldn't read it. `still` is asked first, so old jobs are skipped. */
export function optimizeSvg(text: string, options: SvgOptions, still: () => boolean): Promise<string | null> {
  const job = queue.then(() => (still() ? run(text, options) : null));
  queue = job.catch(() => undefined);
  return job;
}

const SIDE = 320;

async function pixels(text: string, w: number, h: number): Promise<Uint8ClampedArray> {
  const url = URL.createObjectURL(new Blob([normalizeSvg(text).svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(img, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Draws both and says how much of the picture looks different (0 to 100), or null if this browser couldn't draw them. */
export async function svgDifference(before: string, after: string): Promise<number | null> {
  try {
    const { width, height } = normalizeSvg(before);
    const k = SIDE / Math.max(width, height);
    const w = Math.max(1, Math.round(width * k));
    const h = Math.max(1, Math.round(height * k));
    const gaps = pixelGaps(await pixels(before, w, h), await pixels(after, w, h));
    let n = 0;
    for (const g of gaps) if (g > 40) n++;
    return (n / gaps.length) * 100;
  } catch {
    return null;
  }
}

/** Less than this is the edges of shapes landing a hair differently. */
export const SAME = 0.15;

/* ---------- as code ---------- */

/** kebab-case to camelCase, for React: stroke-width becomes strokeWidth. */
const camel = (s: string) => s.replace(/[-:]([a-z])/g, (_, c: string) => c.toUpperCase());
const jsxText = (s: string) => s.replace(/[{}<>]/g, (c) => `{"${c}"}`);

function jsxAttr(name: string, value: string): string {
  if (name === "class") return `className=${JSON.stringify(value)}`;
  if (name === "style") {
    const rules = value
      .split(";")
      .map((r) => r.split(/:([\s\S]*)/).map((v) => v.trim()))
      .filter(([k, v]) => k && v)
      .map(([k, v]) => `${k.startsWith("--") ? JSON.stringify(k) : camel(k.replace(/^-ms-/, "ms-"))}: ${JSON.stringify(v)}`);
    return `style={{ ${rules.join(", ")} }}`;
  }
  const key = name === "xlink:href" ? "href" : /^(data|aria)-/.test(name) ? name : camel(name);
  return /["\\\n{}]/.test(value) ? `${key}={${JSON.stringify(value)}}` : `${key}="${value}"`;
}

function jsxNode(el: Element, root = false): string {
  const attrs = Array.from(el.attributes)
    .filter((a) => !/^(xmlns:|on)/i.test(a.name) && a.name !== "xml:space")
    .map((a) => ` ${jsxAttr(a.name, a.value)}`)
    .join("");
  const kids = Array.from(el.childNodes)
    .map((n) => {
      if (n.nodeType === 1) return (n as Element).localName === "script" ? "" : jsxNode(n as Element);
      if (n.nodeType !== 3 && n.nodeType !== 4) return "";
      const t = n.nodeValue ?? "";
      if (el.localName === "style") return `{${JSON.stringify(t)}}`;
      return t.trim() ? jsxText(t) : "";
    })
    .join("");
  const open = `<${el.tagName}${attrs}${root ? " {...props}" : ""}`;
  return kids ? `${open}>${kids}</${el.tagName}>` : `${open} />`;
}

/** "arrow left-2.svg" becomes ArrowLeft2. */
export function componentName(file: string): string {
  const words = file.replace(/\.svg$/i, "").split(/[^A-Za-z0-9]+/).filter(Boolean);
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  return /^[A-Za-z]/.test(name) ? name : `Icon${name}`;
}

/** A React component. Scripts and event handlers are left out. */
export function svgToReact(svg: string, file: string): string {
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  if (root.localName !== "svg") return "";
  return `export function ${componentName(file)}(props) {\n  return (\n    ${jsxNode(root, true)}\n  );\n}`;
}
