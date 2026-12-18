/**
 * Flowcharts from text. Reads the flowchart part of Mermaid (boxes, questions, start and end, arrows with
 * words, `&` and `;`), lays it out in layers, and draws an SVG. No library: the layout is a small layered
 * one (ranks by longest path, stand-ins for long arrows, a few ordering passes), which keeps charts tidy
 * without dragging.
 */

export type Shape = "box" | "round" | "pill" | "circle" | "diamond" | "data";
export type Dir = "TD" | "LR";

export interface FlowNode {
  id: string;
  label: string;
  shape: Shape;
  order: number;
}

export interface FlowEdge {
  a: string;
  b: string;
  label: string;
  dotted?: boolean;
  thick?: boolean;
  plain?: boolean;
}

export interface FlowModel {
  nodes: Map<string, FlowNode>;
  edges: FlowEdge[];
  dir: Dir;
  /** [line number, what went wrong] */
  problems: [number, string][];
}

export type Look = "colour" | "plain";
export type Letters = "sans" | "serif";

export interface DrawOptions {
  look?: Look;
  font?: Letters;
  /** The box drawn as picked. */
  sel?: string | null;
  /** For the editor in a page: the picked box's words are left to the caller, and arrows get a wide edge to click. */
  edit?: boolean;
  /** The arrow drawn as picked (its place in `model.edges`). */
  arrow?: number;
}

/** Width of a line of text in pixels. In the browser this uses a canvas; tests pass a simple one. */
export type Measure = (text: string, px: number, font: Letters) => number;

export const FONTS: Record<Letters, string> = {
  sans: "Arial, Helvetica, 'Liberation Sans', sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
};

export const SAMPLE_FLOW = `flowchart TD
  open([Open the app]) --> signed{Signed in?}
  signed -- Yes --> files[Files page]
  signed -- No --> login[Sign-in page]
  login --> check{Password right?}
  check -- Yes --> files
  check -- No --> error[Say what went wrong]
  error --> login
  files --> upload([Upload files])`;

/* ---------- reading the text ---------- */

const ID = String.raw`[A-Za-z_\u00C0-\uFFFF][\w\u00C0-\uFFFF]*(?:-(?!-)[\w\u00C0-\uFFFF]+)*`;
const NODE = new RegExp(String.raw`\s*(${ID})\s*(\(\[([^\]]*)\]\)|\[\(([^)]*)\)\]|\(\(([^)]*)\)\)|\{([^}]*)\}|\[\/([^\]]*)\/\]|\[([^\]]*)\]|\(([^)]*)\))?`, "uy");
const EDGE = /\s*(?:--\s*([^\s>\-.=][^>]*?)\s*-->|(-->|-\.->|==>|---)\s*\|([^|]*)\||(-\.->|==>|-->|---))\s*/y;
const AMP = /\s*&\s*/y;
const SKIP = /^(classDef|class|style|linkStyle|click|subgraph|end|direction)\b/;

export const MAX_LINES = 2000;

export function parseFlow(src: string): FlowModel {
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  const problems: [number, string][] = [];
  let dir: Dir = "TD";
  let skipped = false;
  const lines = src.replace(/\r/g, "").split("\n").slice(0, MAX_LINES);
  lines.forEach((raw, ln) => {
    for (const part of raw.replace(/%%.*$/, "").split(";")) {
      const line = part.trim();
      if (!line) continue;
      const hd = /^(flowchart|graph)(\s+(TD|TB|LR|RL|BT))?\s*$/i.exec(line);
      if (hd) {
        dir = /LR|RL/i.test(hd[3] || "") ? "LR" : "TD";
        continue;
      }
      if (SKIP.test(line)) {
        if (!skipped) problems.push([ln + 1, "Skipped: colours, styles and groups aren't drawn here."]);
        skipped = true;
        continue;
      }
      let pos = 0;
      const made: string[] = [];
      const readNode = (): FlowNode | null => {
        NODE.lastIndex = pos;
        const m = NODE.exec(line);
        if (!m) return null;
        pos = NODE.lastIndex;
        const id = m[1];
        let shape: Shape = "box";
        let label: string | null = null;
        if (m[3] != null) [shape, label] = ["pill", m[3]];
        else if (m[4] != null) [shape, label] = ["data", m[4]];
        else if (m[5] != null) [shape, label] = ["circle", m[5]];
        else if (m[6] != null) [shape, label] = ["diamond", m[6]];
        else if (m[7] != null) [shape, label] = ["data", m[7]];
        else if (m[8] != null) label = m[8];
        else if (m[9] != null) [shape, label] = ["round", m[9]];
        if (label != null) label = label.trim().replace(/^"(.*)"$/, "$1").replace(/<br\s*\/?>/gi, " ");
        let n = nodes.get(id);
        if (!n) {
          n = { id, label: label ?? id, shape, order: nodes.size };
          nodes.set(id, n);
          made.push(id);
        } else if (label != null) {
          n.label = label;
          n.shape = shape;
        }
        return n;
      };
      const readGroup = () => {
        const first = readNode();
        if (!first) return null;
        const g = [first];
        for (;;) {
          AMP.lastIndex = pos;
          if (!AMP.exec(line)) break;
          pos = AMP.lastIndex;
          const n = readNode();
          if (!n) return null;
          g.push(n);
        }
        return g;
      };
      let prev = readGroup();
      let ok = !!prev;
      const mine: FlowEdge[] = [];
      while (ok && prev) {
        EDGE.lastIndex = pos;
        const e = EDGE.exec(line);
        if (!e) break;
        pos = EDGE.lastIndex;
        const next = readGroup();
        if (!next) {
          ok = false;
          break;
        }
        const arrow = e[2] ?? e[4] ?? "-->";
        const label = (e[1] ?? e[3] ?? "").trim();
        for (const a of prev) for (const b of next) mine.push({ a: a.id, b: b.id, label, ...(arrow === "-.->" && { dotted: true }), ...(arrow === "==>" && { thick: true }), ...(arrow === "---" && { plain: true }) });
        prev = next;
      }
      if (!ok || line.slice(pos).trim()) {
        for (const id of made) nodes.delete(id);
        problems.push([ln + 1, "Couldn't read this line. Write it like: a[First step] --> b[Next step]"]);
        continue;
      }
      edges.push(...mine);
    }
  });
  return { nodes, edges, dir, problems };
}

/* ---------- writing the text back ---------- */

const OPEN: Record<Shape, [string, string]> = { box: ["[", "]"], round: ["(", ")"], pill: ["([", "])"], circle: ["((", "))"], diamond: ["{", "}"], data: ["[/", "/]"] };
/** Characters that would end a label early. */
const cleanLabel = (s: string) => s.replace(/[[\]{}()|;"]/g, "").replace(/\s+/g, " ");
/** A label as it goes between the brackets. Quotes keep "/path/" from reading as an input box. */
const inBox = (shape: Shape, s: string) => {
  const t = cleanLabel(s);
  return /^\s*\//.test(t) && (shape === "box" || shape === "pill") ? `"${t.trim()}"` : t;
};
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Changes the words in one box, wherever it's first given a label (or first named). */
export function relabel(src: string, n: FlowNode, label: string): string {
  const [a, b] = OPEN[n.shape];
  const def = new RegExp(String.raw`(^|[^\w\u00C0-\uFFFF-])${reEsc(n.id)}(\s*(\(\[[^\]]*\]\)|\[\([^)]*\)\]|\(\([^)]*\)\)|\{[^}]*\}|\[\/[^\]]*\/\]|\[[^\]]*\]|\([^)]*\)))`, "mu");
  const next = `${n.id}${a}${inBox(n.shape, label)}${b}`;
  if (def.test(src)) return src.replace(def, (_all, pre: string) => `${pre}${next}`);
  const bare = new RegExp(String.raw`(^|[^\w\u00C0-\uFFFF-])${reEsc(n.id)}(?![\w\u00C0-\uFFFF-])`, "mu");
  return src.replace(bare, (_all, pre: string) => `${pre}${next}`);
}

/** A new box name that isn't taken. */
export function newId(m: FlowModel): string {
  let k = m.nodes.size + 1;
  while (m.nodes.has(`s${k}`)) k++;
  return `s${k}`;
}

/** The whole chart as tidy text, one arrow per line. */
export function serializeFlow(m: FlowModel): string {
  const done = new Set<string>();
  const ref = (id: string) => {
    const n = m.nodes.get(id)!;
    if (done.has(id)) return id;
    done.add(id);
    const [a, b] = OPEN[n.shape];
    return `${id}${a}${inBox(n.shape, n.label)}${b}`;
  };
  const lines = [`flowchart ${m.dir}`];
  for (const e of m.edges) {
    const arrow = e.dotted ? "-.->" : e.thick ? "==>" : e.plain ? "---" : "-->";
    const words = cleanLabel(e.label).trim();
    // Words that start like an arrow, or hold one, are safe between bars.
    const mid = !words ? arrow : arrow === "-->" && !/^[-.=]|>|-$/.test(words) ? `-- ${words} -->` : `${arrow}|${words}|`;
    lines.push(`  ${ref(e.a)} ${mid} ${ref(e.b)}`);
  }
  for (const id of m.nodes.keys()) if (!done.has(id)) lines.push(`  ${ref(id)}`);
  return lines.join("\n");
}

/** Lines that are only notes to yourself, kept when the text is written again. */
const ownNotes = (src: string) => src.split("\n").filter((l) => /^\s*%%/.test(l));
/** Writes a changed chart, with its notes at the end. */
const rewrite = (src: string, m: FlowModel) => [serializeFlow(m), ...ownNotes(src)].join("\n");

/** Removes a box and its arrows. */
export function deleteNode(src: string, id: string): string {
  const m = parseFlow(src);
  m.nodes.delete(id);
  m.edges = m.edges.filter((e) => e.a !== id && e.b !== id);
  return rewrite(src, m);
}

/** The words for a new arrow out of a box: a question's first two are Yes, then No. */
function nextWords(m: FlowModel, a: string): string {
  if (m.nodes.get(a)?.shape !== "diamond") return "";
  const used = m.edges.filter((e) => e.a === a).map((e) => e.label);
  return !used.includes("Yes") ? "Yes" : !used.includes("No") ? "No" : "";
}

const FIRST_WORDS: Partial<Record<Shape, string>> = { diamond: "Question?", pill: "End" };

/**
 * Adds a box after another (or after the last one). When exactly one arrow leaves that box, the new one
 * goes in between; a question's arrows, and an end, are added to the side instead.
 */
export function insertBox(src: string, shape: Shape, from: string | null): { src: string; id: string } {
  const m = parseFlow(src);
  const id = newId(m);
  const a = from && m.nodes.has(from) ? from : ([...m.nodes.keys()].pop() ?? null);
  m.nodes.set(id, { id, label: FIRST_WORDS[shape] ?? "New step", shape, order: m.nodes.size });
  if (a) {
    const outs = m.edges.filter((e) => e.a === a);
    if (outs.length === 1 && m.nodes.get(a)!.shape !== "diamond" && shape !== "pill") {
      const i = m.edges.indexOf(outs[0]);
      const was = outs[0].b;
      m.edges.splice(i, 1, { ...outs[0], b: id }, { a: id, b: was, label: shape === "diamond" ? "Yes" : "" });
    } else m.edges.push({ a, b: id, label: nextWords(m, a) });
  }
  return { src: rewrite(src, m), id };
}

/** Changes a box's words in place; if the text can't take that, the chart is written again. */
export function renameBox(src: string, id: string, label: string): string {
  const m = parseFlow(src);
  const n = m.nodes.get(id);
  if (!n) return src;
  const want = cleanLabel(label).trim();
  const out = relabel(src, n, want || " ");
  const got = parseFlow(out);
  if (got.nodes.get(id)?.label === want && got.nodes.size === m.nodes.size && got.edges.length === m.edges.length) return out;
  n.label = want;
  return rewrite(src, m);
}

export function setShape(src: string, id: string, shape: Shape): string {
  const m = parseFlow(src);
  const n = m.nodes.get(id);
  if (!n || n.shape === shape) return src;
  n.shape = shape;
  return rewrite(src, m);
}

/** Draws an arrow between two boxes; nothing changes if there already is one. */
export function connect(src: string, a: string, b: string): string {
  const m = parseFlow(src);
  if (!m.nodes.has(a) || !m.nodes.has(b) || m.edges.some((e) => e.a === a && e.b === b)) return src;
  m.edges.push({ a, b, label: nextWords(m, a) });
  return rewrite(src, m);
}

/** Words on an arrow, by its place in the chart. */
export function setArrowWords(src: string, i: number, words: string): string {
  const m = parseFlow(src);
  if (!m.edges[i]) return src;
  m.edges[i].label = cleanLabel(words).trim();
  return rewrite(src, m);
}

export function cutArrow(src: string, i: number): string {
  const m = parseFlow(src);
  if (!m.edges[i]) return src;
  m.edges.splice(i, 1);
  return rewrite(src, m);
}

/** Adds a step or a question after a box (or at the end), and gives its name. */
export function addAfter(src: string, kind: "step" | "q", from: string | null): { src: string; id: string } {
  const m = parseFlow(src);
  const id = newId(m);
  const def = kind === "q" ? `${id}{Question?}` : `${id}[New step]`;
  const after = from ?? [...m.nodes.keys()].pop() ?? null;
  const base = src.trim() ? src.replace(/\s*$/, "") : "flowchart TD";
  return { src: `${base}\n  ${after ? `${after} --> ` : ""}${def}`, id };
}

/** Sets the direction line, adding one if there isn't. */
export function setDir(src: string, d: Dir): string {
  const head = /^\s*(flowchart|graph)\b[^\n;]*/m;
  return head.test(src) ? src.replace(head, `flowchart ${d}`) : `flowchart ${d}\n${src}`;
}

/* ---------- layout ---------- */

interface LNode {
  id: string;
  dummy: boolean;
  r: number;
  /** size across and along the layers */
  cs: number;
  ms: number;
  order: number;
  i: number;
  key: number;
  c: number;
  m: number;
  node?: FlowNode & { w: number; h: number; lines: string[] };
}

interface LEdge extends FlowEdge {
  back?: boolean;
  chain?: LNode[];
}

export interface Drawn {
  svg: string;
  w: number;
  h: number;
  boxes: number;
  arrows: number;
  /** Where each box is, by its name. */
  rects: Map<string, { x: number; y: number; w: number; h: number; shape: Shape }>;
  /** Where each arrow's words go, in the order of `model.edges`. */
  spots: [number, number][];
}

const FS = 14;
const LH = 18;
const LFS = 12.5;

function wrap(t: string, max: number, font: Letters, measure: Measure): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of t.split(/\s+/).filter(Boolean)) {
    const n = cur ? `${cur} ${w}` : w;
    if (cur && measure(n, FS, font) > max) {
      out.push(cur);
      cur = w;
    } else cur = n;
  }
  out.push(cur);
  return out;
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f1 = (n: number) => String(Math.round(n * 10) / 10);

let uid = 0;

export function drawFlow(model: FlowModel, o: DrawOptions, measure: Measure): Drawn {
  const font = o.font ?? "sans";
  const colour = o.look !== "plain";
  const TD = model.dir !== "LR";
  // Sideways charts leave room between boxes for the longest words on an arrow.
  const G = TD ? 58 : Math.min(200, Math.max(72, ...model.edges.filter((e) => e.label && e.a !== e.b).map((e) => measure(e.label, LFS, font) + 54)));
  const PAD = 24;
  const list = [...model.nodes.values()].map((n) => {
    const lines = wrap(n.label || " ", n.shape === "diamond" ? 120 : 150, font, measure);
    const tw = Math.max(20, ...lines.map((l) => measure(l, FS, font)));
    let w: number;
    let h: number;
    if (n.shape === "diamond") {
      w = Math.max(120, tw * 1.5 + 40);
      h = Math.max(72, lines.length * LH * 1.5 + 40);
    } else if (n.shape === "circle") w = h = Math.max(72, tw + 30, lines.length * LH + 30);
    else {
      w = Math.max(104, tw + 34 + (n.shape === "data" ? 24 : 0));
      h = lines.length * LH + 24;
    }
    return { ...n, w, h, lines };
  });
  if (!list.length) return { svg: "", w: 0, h: 0, boxes: 0, arrows: 0, rects: new Map(), spots: [] };
  const all = new Map<string, LNode>(list.map((n) => [n.id, { id: n.id, dummy: false, r: 0, cs: TD ? n.w : n.h, ms: TD ? n.h : n.w, order: n.order, i: 0, key: 0, c: 0, m: 0, node: n }]));
  const edges: LEdge[] = model.edges.map((e) => ({ ...e }));

  // Arrows that point back up the chart (loops), so the ranks can still flow one way.
  const out = new Map<string, number[]>(list.map((n) => [n.id, []]));
  edges.forEach((e, i) => out.get(e.a)!.push(i));
  const seen = new Map<string, number>();
  const visit = (start: string) => {
    // Iterative depth-first search, so long charts can't overflow the stack.
    const stack: [string, number][] = [[start, 0]];
    seen.set(start, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const outs = out.get(top[0])!;
      if (top[1] >= outs.length) {
        seen.set(top[0], 2);
        stack.pop();
        continue;
      }
      const ei = outs[top[1]++];
      const b = edges[ei].b;
      if (seen.get(b) === 1) edges[ei].back = true;
      else if (!seen.get(b)) {
        seen.set(b, 1);
        stack.push([b, 0]);
      }
    }
  };
  for (const n of list) if (!seen.get(n.id)) visit(n.id);
  const rank = new Map(list.map((n) => [n.id, 0]));
  for (let k = 0; k < list.length; k++) {
    let moved = false;
    for (const e of edges) {
      if (e.a === e.b || e.back) continue;
      if (rank.get(e.b)! < rank.get(e.a)! + 1) {
        rank.set(e.b, rank.get(e.a)! + 1);
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const n of all.values()) n.r = rank.get(n.id)!;

  // Long arrows get stand-ins on the layers they cross, so they go round boxes.
  const segs: [LNode, LNode][] = [];
  for (const e of edges) {
    const A = all.get(e.a)!;
    const B = all.get(e.b)!;
    if (e.a === e.b || e.back || B.r <= A.r) {
      e.back = true;
      continue;
    }
    e.chain = [A];
    for (let r = A.r + 1; r < B.r; r++) {
      const d: LNode = { id: `~${e.a}>${e.b}:${r}`, dummy: true, r, cs: 14, ms: 0, order: A.order + 0.5, i: 0, key: 0, c: 0, m: 0 };
      all.set(d.id, d);
      e.chain.push(d);
    }
    e.chain.push(B);
    for (let k = 0; k + 1 < e.chain.length; k++) segs.push([e.chain[k], e.chain[k + 1]]);
  }
  const nodesAll = [...all.values()];
  const maxR = Math.max(...nodesAll.map((n) => n.r));
  const L: LNode[][] = Array.from({ length: maxR + 1 }, () => []);
  [...nodesAll].sort((a, b) => a.order - b.order).forEach((n) => L[n.r].push(n));
  const preds = new Map<LNode, LNode[]>();
  const succs = new Map<LNode, LNode[]>();
  for (const [u, v] of segs) {
    if (!succs.has(u)) succs.set(u, []);
    succs.get(u)!.push(v);
    if (!preds.has(v)) preds.set(v, []);
    preds.get(v)!.push(u);
  }
  L.forEach((ly) => ly.forEach((n, i) => (n.i = i)));
  for (let s = 0; s < 6; s++) {
    const down = s % 2 === 0;
    const order = down ? L.map((_, r) => r).slice(1) : L.map((_, r) => r).reverse().slice(1);
    for (const r of order) {
      const nb = down ? preds : succs;
      for (const n of L[r]) {
        const p = nb.get(n);
        n.key = p?.length ? p.reduce((a, x) => a + x.i, 0) / p.length : n.i;
      }
      L[r].sort((a, b) => a.key - b.key || a.i - b.i);
      L[r].forEach((n, i) => (n.i = i));
    }
  }

  // Positions: layers along the main direction, boxes spread across.
  const T = L.map((ly) => Math.max(0, ...ly.map((n) => n.ms)));
  const top: number[] = [];
  let acc = PAD;
  L.forEach((_, r) => {
    top[r] = acc;
    acc += T[r] + G;
  });
  // An arrow passing a question keeps further off, so it isn't taken for one of the question's own.
  const asks = (n: LNode) => n.node?.shape === "diamond";
  const sep = (a: LNode, b: LNode) => (a.cs + b.cs) / 2 + (a.dummy || b.dummy ? (asks(a) || asks(b) ? 42 : 18) : 40);
  for (const ly of L) {
    let x = 0;
    ly.forEach((n, i) => {
      if (i) x += sep(ly[i - 1], n);
      n.c = x;
    });
    for (const n of ly) n.c -= x / 2;
  }
  const place = (ly: LNode[], want: number[]) => {
    const Lp: number[] = [];
    const Rp: number[] = [];
    ly.forEach((n, i) => (Lp[i] = i ? Math.max(want[i], Lp[i - 1] + sep(ly[i - 1], n)) : want[i]));
    for (let i = ly.length - 1; i >= 0; i--) Rp[i] = i < ly.length - 1 ? Math.min(want[i], Rp[i + 1] - sep(ly[i], ly[i + 1])) : want[i];
    ly.forEach((n, i) => (n.c = (Lp[i] + Rp[i]) / 2));
    for (let i = 1; i < ly.length; i++) ly[i].c = Math.max(ly[i].c, ly[i - 1].c + sep(ly[i - 1], ly[i]));
  };
  for (let s = 0; s < 10; s++) {
    const rs = s % 2 === 0 ? L.map((_, r) => r) : L.map((_, r) => r).reverse();
    for (const r of rs) {
      const want = L[r].map((n) => {
        const a = (preds.get(n) ?? []).concat(succs.get(n) ?? []);
        return a.length ? a.reduce((t, x) => t + x.c, 0) / a.length : n.c;
      });
      place(L[r], want);
    }
  }
  // A box almost under the one it follows goes right under it, so the arrow between them is straight.
  for (const ly of L.slice(1))
    ly.forEach((n, i) => {
      const p = preds.get(n) ?? [];
      if (p.length !== 1 || Math.abs(p[0].c - n.c) >= 12) return;
      const d = p[0].c - n.c;
      const near = d > 0 ? ly[i + 1] : ly[i - 1];
      if (!near || Math.abs(near.c - n.c) - Math.abs(d) >= sep(near, n) - 12) n.c = p[0].c;
    });
  const minC = Math.min(...nodesAll.map((n) => n.c - n.cs / 2));
  for (const n of nodesAll) {
    n.c += PAD - minC;
    n.m = top[n.r] + T[n.r] / 2;
  }

  // Arrows.
  const P = (c: number, m: number): [number, number] => (TD ? [c, m] : [m, c]);
  const paths: { pts: [number, number][]; e: LEdge }[] = [];
  const spot = new Map<LEdge, [number, number]>();
  const forward = edges.filter((x) => !x.back);
  const outsOf = (id: string) => forward.filter((e) => e.a === id).length;
  // Arrows coming into the same box from the same side spread along its edge, so they don't look like one doubled line.
  const into = new Map<string, LEdge[]>();
  for (const e of forward) {
    const k = e.b;
    if (!into.has(k)) into.set(k, []);
    into.get(k)!.push(e);
  }
  // Left to right in the order they come from, so they don't cross just before the box.
  for (const g of into.values()) g.sort((x, y) => x.chain![x.chain!.length - 2].c - y.chain![y.chain!.length - 2].c);
  /** Whether a long arrow can pass a layer at `c`: clear of its boxes, and on the same side of them as planned. */
  const clear = (v: LNode, c: number) => L[v.r].every((x) => x === v || (Math.abs(x.c - c) >= x.cs / 2 + (asks(x) ? 42 : 14) && x.c > c === x.c > v.c));
  for (const e of forward) {
    const chain = e.chain!;
    const A = chain[0];
    const nxt = chain[1];
    const pts: [number, number][] = [];
    const diff = nxt.c - A.c;
    const side = A.node?.shape === "diamond" && outsOf(A.id) > 1 && Math.abs(diff) > A.cs * 0.3;
    let lab: [number, number];
    if (side) {
      // The words sit on the line: on the way out when there's room, or on the way down.
      const sg = Math.sign(diff);
      const cx = A.c + (sg * A.cs) / 2;
      const half = (TD ? (e.label ? measure(e.label, LFS, font) : 0) + 14 : 20) / 2;
      const lane = sg * (nxt.c - cx) >= 18 ? nxt.c : cx + sg * 18;
      pts.push([cx, A.m], [lane, A.m]);
      lab = Math.abs(lane - cx) > half * 2 + 22 ? [cx + sg * (half + 10), A.m] : [lane, A.m + Math.max(24, A.ms * 0.36)];
    } else {
      pts.push([A.c, A.m + A.ms / 2]);
      lab = [A.c, A.m + A.ms / 2 + (TD ? 20 : (e.label ? measure(e.label, LFS, font) : 0) / 2 + 13)];
    }
    const B = chain[chain.length - 1];
    const ins = into.get(B.id)!;
    const spread = ins.length > 1 ? (ins.indexOf(e) - (ins.length - 1) / 2) * Math.min(22, (B.cs * 0.6) / ins.length) : 0;
    for (let k = 1; k < chain.length; k++) {
      const v = chain[k];
      const last = pts[pts.length - 1];
      let vc = k === chain.length - 1 ? v.c + spread : v.c;
      // A few pixels off is drawn straight, except into a question's point.
      if (v.dummy ? clear(v, last[0]) : v.node!.shape !== "diamond" && Math.abs(last[0] - vc) < (ins.length === 1 ? 10 : 7)) vc = last[0];
      const ym = top[v.r] - G / 2;
      if (Math.abs(last[0] - vc) > 0.5) pts.push([last[0], ym], [vc, ym]);
      pts.push(v.dummy ? [vc, top[v.r] + T[v.r]] : [vc, v.m - v.ms / 2]);
    }
    paths.push({ pts, e });
    spot.set(e, lab);
  }
  edges
    .filter((x) => x.back)
    .forEach((e, k) => {
      const A = all.get(e.a)!;
      if (e.a === e.b) {
        // A box's arrow to itself is a small loop on its edge.
        const x = A.c + A.cs / 2;
        const q = Math.min(10, A.ms / 4);
        paths.push({ pts: [[x, A.m - q], [x + 18, A.m - q], [x + 18, A.m + q], [x, A.m + q]], e });
        spot.set(e, [x + 18, A.m]);
        return;
      }
      const B = all.get(e.b)!;
      const lo = Math.min(A.r, B.r);
      const hi = Math.max(A.r, B.r);
      const X = Math.max(...nodesAll.filter((n) => n.r >= lo && n.r <= hi).map((n) => n.c + n.cs / 2)) + 30 + k * 18;
      // A loop leaves and arrives beside the box, or between the layers when another box is in the way.
      const blocked = (n: LNode) => L[n.r].some((x) => x !== n && !x.dummy && x.c > n.c && x.c < X);
      const ea = A.c + A.cs / 2;
      const eb = B.c + B.cs / 2;
      const ya = top[A.r] + T[A.r] + G * 0.28;
      const yb = top[B.r] - G * 0.28;
      const start: [number, number][] = blocked(A)
        ? [
            [ea + 14, A.m],
            [ea + 14, ya],
            [X, ya],
          ]
        : [[X, A.m]];
      const end: [number, number][] = blocked(B)
        ? [
            [X, yb],
            [eb + 14, yb],
            [eb + 14, B.m],
          ]
        : [[X, B.m]];
      paths.push({ pts: [[ea, A.m], ...start, ...end, [eb, B.m]], e });
      spot.set(e, [X, (A.m + B.m) / 2 + k * 28]);
    });

  // Drawing.
  const id = `fa${++uid}`;
  const ink = colour ? "#475467" : "#1f2328";
  const FILL: Record<string, [string, string]> | null = colour
    ? { box: ["#eef4ff", "#2f6fdf"], round: ["#eef4ff", "#2f6fdf"], data: ["#f4f0ff", "#7c4ddb"], pill: ["#e9f8ef", "#13a26b"], circle: ["#e9f8ef", "#13a26b"], diamond: ["#fff4e5", "#d97706"] }
    : null;
  const rounded = (pts: [number, number][], rad = 9) => {
    const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.5).map(([c, m]) => P(c, m));
    let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) {
      const [ax, ay] = p[i - 1];
      const [bx, by] = p[i];
      const [cx, cy] = p[i + 1];
      const l1 = Math.hypot(bx - ax, by - ay);
      const l2 = Math.hypot(cx - bx, cy - by);
      const r = Math.min(rad, l1 / 2, l2 / 2);
      d += ` L${f1(bx - ((bx - ax) / l1) * r)} ${f1(by - ((by - ay) / l1) * r)} Q${f1(bx)} ${f1(by)} ${f1(bx + ((cx - bx) / l2) * r)} ${f1(by + ((cy - by) / l2) * r)}`;
    }
    const z = p[p.length - 1];
    return `${d} L${f1(z[0])} ${f1(z[1])}`;
  };
  const rects: Drawn["rects"] = new Map();
  let W = 0;
  let H = 0;
  const grow = ([x, y]: [number, number]) => {
    W = Math.max(W, x);
    H = Math.max(H, y);
  };
  const nodeSvg = list
    .map((n) => {
      const ln = all.get(n.id)!;
      const [x, y] = P(ln.c, ln.m);
      grow([x + n.w / 2, y + n.h / 2]);
      const [fill, stroke] = FILL ? FILL[n.shape] : ["#ffffff", "#1f2328"];
      const l = x - n.w / 2;
      const t = y - n.h / 2;
      rects.set(n.id, { x: l, y: t, w: n.w, h: n.h, shape: n.shape });
      const st = `fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"`;
      const shape =
        n.shape === "diamond"
          ? `<polygon points="${f1(x)},${f1(t)} ${f1(x + n.w / 2)},${f1(y)} ${f1(x)},${f1(t + n.h)} ${f1(l)},${f1(y)}" ${st}/>`
          : n.shape === "circle"
            ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(n.w / 2)}" ${st}/>`
            : n.shape === "data"
              ? `<polygon points="${f1(l + 12)},${f1(t)} ${f1(l + n.w)},${f1(t)} ${f1(l + n.w - 12)},${f1(t + n.h)} ${f1(l)},${f1(t + n.h)}" ${st}/>`
              : `<rect x="${f1(l)}" y="${f1(t)}" width="${f1(n.w)}" height="${f1(n.h)}" rx="${n.shape === "pill" ? f1(n.h / 2) : n.shape === "round" ? 14 : 6}" ${st}/>`;
      const y0 = y - ((n.lines.length - 1) * LH) / 2 + FS * 0.35;
      const txt = `<text x="${f1(x)}" text-anchor="middle" font-size="${FS}" fill="#111111">${n.lines.map((s, i) => `<tspan x="${f1(x)}" y="${f1(y0 + i * LH)}">${xml(s)}</tspan>`).join("")}</text>`;
      const sel = o.sel === n.id ? `<rect x="${f1(l - 6)}" y="${f1(t - 6)}" width="${f1(n.w + 12)}" height="${f1(n.h + 12)}" rx="10" fill="none" stroke="#f25a18" stroke-width="2" stroke-dasharray="5 4"/>` : "";
      return `<g data-box="${xml(n.id)}" style="cursor:pointer">${sel}${shape}${o.edit && o.sel === n.id ? "" : txt}</g>`;
    })
    .join("");
  const edgeSvg = paths
    .map(({ pts, e }) => {
      for (const [c, m] of pts) grow(P(c, m));
      const dash = e.dotted ? ' stroke-dasharray="5 4"' : "";
      const i = edges.indexOf(e);
      const d = rounded(pts);
      const hit = o.edit ? `<path data-arrow="${i}" d="${d}" fill="none" stroke="transparent" stroke-width="16" style="cursor:pointer"/>` : "";
      return `<path d="${d}" fill="none" stroke="${o.arrow === i ? "#f25a18" : ink}" stroke-width="${e.thick || o.arrow === i ? 3 : 1.6}"${dash}${e.plain ? "" : ` marker-end="url(#${id})"`}/>${hit}`;
    })
    .join("");
  const spots = edges.map((e) => P(...spot.get(e)!));
  const labSvg = edges
    .map((e, i) => {
      const t = e.label;
      if (!t) return "";
      const [x, y] = spots[i];
      const w = measure(t, LFS, font) + 14;
      grow([x + w / 2, y + 10]);
      return `<g${o.edit ? ` data-arrow="${i}" style="cursor:pointer"` : ""}><rect x="${f1(x - w / 2)}" y="${f1(y - 10)}" width="${f1(w)}" height="20" rx="10" fill="#ffffff" stroke="#d0d5dd"/><text x="${f1(x)}" y="${f1(y + 4.3)}" text-anchor="middle" font-size="${LFS}" fill="#344054">${xml(t)}</text></g>`;
    })
    .join("");
  W = Math.ceil(W + PAD);
  H = Math.ceil(H + PAD);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONTS[font]}" role="img" aria-label="Flowchart with ${list.length} boxes"><defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${ink}"/></marker></defs><rect width="${W}" height="${H}" fill="#ffffff"/>${edgeSvg}${labSvg}${nodeSvg}</svg>`;
  return { svg, w: W, h: H, boxes: list.length, arrows: edges.length, rects, spots };
}

/** A rough measure for tests and the server: average letter widths of Arial. */
export const roughMeasure: Measure = (t, px) => [...t].length * px * 0.55;

/** In the browser: a canvas measures with the chart's own font. */
export function canvasMeasure(): Measure {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return roughMeasure;
  return (t, px, font) => {
    ctx.font = `${px}px ${FONTS[font]}`;
    return ctx.measureText(t).width;
  };
}
