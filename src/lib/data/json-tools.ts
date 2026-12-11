import type { Table } from "./csv";
import type { JsonNode } from "@/lib/text/json";

/** Object keys and strings are kept as written, quotes included; this reads them. */
export const unquote = (raw: string): string => JSON.parse(raw) as string;

export type PathPart = string | number;

const IDENT = /^[A-Za-z_$][\w$]*$/;

/** A path you can paste into JavaScript: users[0].name, or a["first-name"] for awkward keys. */
export function formatPath(parts: PathPart[], root = ""): string {
  let s = root;
  for (const p of parts) {
    if (typeof p === "number") s += `[${p}]`;
    else if (IDENT.test(p)) s += s ? `.${p}` : p;
    else s += `[${JSON.stringify(p)}]`;
  }
  return s;
}

/** The value at a path. With repeated keys, the last one wins, as in JSON.parse. */
export function getAt(node: JsonNode, parts: PathPart[]): JsonNode | undefined {
  let n: JsonNode | undefined = node;
  for (const p of parts) {
    if (!n) return undefined;
    if (n.t === "arr" && typeof p === "number") n = n.items[p];
    else if (n.t === "obj" && typeof p === "string") {
      let found: JsonNode | undefined;
      for (const [k, v] of n.entries) if (unquote(k) === p) found = v;
      n = found;
    }
    else return undefined;
  }
  return n;
}

/** How many values there are and how deep they go, without recursion (big files would overflow the stack). */
export function measure(node: JsonNode): { values: number; depth: number } {
  let values = 0;
  let depth = 0;
  const stack: [JsonNode, number][] = [[node, 0]];
  while (stack.length) {
    const [n, d] = stack.pop()!;
    values++;
    depth = Math.max(depth, d);
    if (n.t === "obj") for (const [, v] of n.entries) stack.push([v, d + 1]);
    else if (n.t === "arr") for (const v of n.items) stack.push([v, d + 1]);
  }
  return { values, depth };
}

/** A short text for a value: its text for strings and numbers, {3 keys} or [120 items] for the rest. */
export function preview(n: JsonNode): string {
  if (n.t === "obj") return `{${n.entries.length} ${n.entries.length === 1 ? "key" : "keys"}}`;
  if (n.t === "arr") return `[${n.items.length} ${n.items.length === 1 ? "item" : "items"}]`;
  return n.raw;
}

export interface Match {
  parts: PathPart[];
  /** Where the text was found. */
  on: "key" | "value";
  value: string;
}

/** Keys and plain values containing the text, ignoring case. Stops at `limit`. */
export function searchJson(node: JsonNode, query: string, limit = 100): { matches: Match[]; more: boolean } {
  const q = query.toLowerCase();
  const matches: Match[] = [];
  let more = false;
  const stack: [JsonNode, PathPart[]][] = [[node, []]];
  while (stack.length) {
    const [n, parts] = stack.pop()!;
    const kids: [JsonNode, PathPart[]][] = [];
    if (n.t === "obj") {
      for (const [k, v] of n.entries) {
        const key = unquote(k);
        const at = [...parts, key];
        if (key.toLowerCase().includes(q)) matches.push({ parts: at, on: "key", value: preview(v) });
        kids.push([v, at]);
      }
    } else if (n.t === "arr") n.items.forEach((v, i) => kids.push([v, [...parts, i]]));
    else {
      const text = n.t === "str" ? unquote(n.raw) : n.raw;
      if (parts.length && text.toLowerCase().includes(q)) matches.push({ parts, on: "value", value: n.raw });
    }
    if (matches.length >= limit) {
      more = true;
      break;
    }
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]); // keep document order
  }
  return { matches: matches.slice(0, limit), more };
}

/** Paths of arrays that hold objects, which can become tables. Root first, then in document order. */
export function findTables(node: JsonNode, limit = 12): { parts: PathPart[]; rows: number }[] {
  const out: { parts: PathPart[]; rows: number }[] = [];
  const stack: [JsonNode, PathPart[], number][] = [[node, [], 0]];
  // A queue read by index (shift() is slow on long queues), and a cap so huge files stay quick.
  for (let i = 0; i < stack.length && i < 20_000 && out.length < limit; i++) {
    const [n, parts, d] = stack[i];
    if (n.t === "arr" && n.items.some((x) => x.t === "obj")) out.push({ parts, rows: n.items.length });
    if (d > 6) continue;
    if (n.t === "obj") for (const [k, v] of n.entries) stack.push([v, [...parts, unquote(k)], d + 1]);
    // Look inside the first item of an array only: the others usually have the same shape.
    else if (n.t === "arr" && n.items[0]) stack.push([n.items[0], [...parts, 0], d + 1]);
  }
  return out;
}

/** One cell's text. Nested arrays are kept as compact JSON. */
function cellText(n: JsonNode): string {
  if (n.t === "str") return unquote(n.raw);
  if (n.t === "lit") return n.raw === "null" ? "" : n.raw;
  if (n.t === "num") return n.raw;
  const compact = (x: JsonNode): string =>
    x.t === "arr" ? `[${x.items.map(compact).join(",")}]` : x.t === "obj" ? `{${x.entries.map(([k, v]) => `${k}:${compact(v)}`).join(",")}}` : x.raw;
  return compact(n);
}

/** Nested objects become columns with dotted names, like address.city. */
function flatten(n: JsonNode, prefix: string, into: Map<string, string>) {
  if (n.t === "obj" && n.entries.length) {
    for (const [k, v] of n.entries) flatten(v, prefix ? `${prefix}.${unquote(k)}` : unquote(k), into);
  } else into.set(prefix || "value", cellText(n));
}

/** An array as a table: every key found in any item becomes a column. */
export function arrayToTable(n: JsonNode): Table | null {
  if (n.t !== "arr") return null;
  const headers = new Map<string, true>();
  const rows = n.items.map((item) => {
    const cells = new Map<string, string>();
    flatten(item, "", cells);
    for (const k of cells.keys()) headers.set(k, true);
    return cells;
  });
  const keys = [...headers.keys()];
  return { headers: keys, rows: rows.map((r) => keys.map((k) => r.get(k) ?? "")) };
}

/* ---------------- JSON to TypeScript ---------------- */

interface Shape {
  prims: Set<"string" | "number" | "boolean" | "null">;
  /** Element shape of arrays seen here; null when every array was empty. */
  arr?: Shape | null;
  obj?: { fields: Map<string, { shape: Shape; seen: number }>; count: number };
}

function merge(a: Shape, b: Shape): Shape {
  const out: Shape = { prims: new Set([...a.prims, ...b.prims]) };
  if (a.arr !== undefined || b.arr !== undefined) {
    const x = a.arr ?? null;
    const y = b.arr ?? null;
    out.arr = x && y ? merge(x, y) : (x ?? y);
  }
  if (a.obj || b.obj) {
    const fields = new Map(a.obj?.fields);
    for (const [k, f] of b.obj?.fields ?? []) {
      const had = fields.get(k);
      fields.set(k, had ? { shape: merge(had.shape, f.shape), seen: had.seen + f.seen } : f);
    }
    out.obj = { fields, count: (a.obj?.count ?? 0) + (b.obj?.count ?? 0) };
  }
  return out;
}

function shapeOf(n: JsonNode): Shape {
  switch (n.t) {
    case "str":
      return { prims: new Set(["string"]) };
    case "num":
      return { prims: new Set(["number"]) };
    case "lit":
      return { prims: new Set([n.raw === "null" ? "null" : "boolean"]) };
    case "arr":
      return { prims: new Set(), arr: n.items.length ? n.items.map(shapeOf).reduce(merge) : null };
    case "obj": {
      const fields = new Map<string, { shape: Shape; seen: number }>();
      for (const [k, v] of n.entries) fields.set(unquote(k), { shape: shapeOf(v), seen: 1 }); // a repeated key: the last wins
      return { prims: new Set(), obj: { fields, count: 1 } };
    }
  }
}

const pascal = (s: string) =>
  s
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("")
    .replace(/^(\d)/, "_$1");

/** users → User, categories → Category, addresses → Address. */
const singular = (s: string) => (/ies$/i.test(s) ? s.slice(0, -3) + "y" : /(ss|x|ch|sh)es$/i.test(s) ? s.slice(0, -2) : /[^s]s$/i.test(s) ? s.slice(0, -1) : s);

export interface TsOptions {
  root: string;
  style: "interface" | "type";
  exported: boolean;
}

/** TypeScript types for a JSON value. Keys missing from some items become optional; mixed values become unions. */
export function jsonToTs(node: JsonNode, o: TsOptions): string {
  const used = new Set<string>();
  const unique = (name: string) => {
    let n = name || "Item";
    for (let k = 2; used.has(n); k++) n = `${name}${k}`;
    used.add(n);
    return n;
  };
  const blocks: string[] = [];
  const pre = o.exported ? "export " : "";

  const expr = (s: Shape, name: string): string => {
    const parts: string[] = [];
    if (s.obj) parts.push(declare(s.obj, name));
    if (s.arr !== undefined) {
      const inner = s.arr ? expr(s.arr, singular(name) === name ? `${name}Item` : singular(name)) : "unknown";
      parts.push(inner.includes(" | ") ? `(${inner})[]` : `${inner}[]`);
    }
    for (const p of ["string", "number", "boolean", "null"] as const) if (s.prims.has(p)) parts.push(p);
    return parts.length ? parts.join(" | ") : "unknown";
  };

  const declare = (obj: NonNullable<Shape["obj"]>, wanted: string): string => {
    const name = unique(pascal(wanted) || "Item");
    const slot = blocks.length;
    blocks.push(""); // keeps parents above their children
    const lines = [...obj.fields].map(([k, f]) => {
      const key = IDENT.test(k) ? k : JSON.stringify(k);
      return `  ${key}${f.seen < obj.count ? "?" : ""}: ${expr(f.shape, k)};`;
    });
    const body = lines.length ? `{\n${lines.join("\n")}\n}` : "{}";
    blocks[slot] = o.style === "interface" ? `${pre}interface ${name} ${body}` : `${pre}type ${name} = ${body};`;
    return name;
  };

  const root = pascal(o.root) || "Root";
  const s = shapeOf(node);
  if (s.obj && !s.arr && !s.prims.size) declare(s.obj, root);
  else {
    used.add(root);
    blocks.unshift("");
    const e = expr(s, root);
    blocks[0] = `${pre}type ${root} = ${e};`;
  }
  return blocks.join("\n\n") + "\n";
}
