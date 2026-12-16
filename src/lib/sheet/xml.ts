/**
 * A small XML reader for spreadsheet files. It keeps element and attribute names without their
 * prefixes ("x:c" → "c", "r:id" → "id"), which is all the spreadsheet readers need, and works the
 * same in the browser and in tests.
 */

export interface El {
  n: string;
  a: Record<string, string>;
  c: (El | string)[];
}

const ENTITY: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

export function decode(s: string): string {
  if (!s.includes("&")) return s;
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return ENTITY[e] ?? m;
  });
}

const local = (name: string) => {
  const i = name.indexOf(":");
  return i < 0 ? name : name.slice(i + 1);
};

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<(\/?)([^\s/>]+)([^>]*?)(\/?)>/g;
const ATTR = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** Parse a document and return its top element. */
export function parseXml(xml: string): El {
  const root: El = { n: "#root", a: {}, c: [] };
  const stack: El[] = [root];
  let last = 0;
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(xml); m; m = TOKEN.exec(xml)) {
    const top = stack[stack.length - 1];
    if (m.index > last && stack.length > 1) top.c.push(decode(xml.slice(last, m.index)));
    last = TOKEN.lastIndex;
    if (m[1] !== undefined) {
      top.c.push(m[1]);
      continue;
    }
    const name = m[3];
    if (!name) continue;
    if (m[2] === "/") {
      // Close up to the matching element; tolerate small mistakes.
      const ln = local(name);
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].n === ln) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const el: El = { n: local(name), a: {}, c: [] };
    const attrs = m[4];
    if (attrs) {
      ATTR.lastIndex = 0;
      for (let a = ATTR.exec(attrs); a; a = ATTR.exec(attrs)) el.a[local(a[1])] = decode(a[2] ?? a[3] ?? "");
    }
    top.c.push(el);
    if (m[5] !== "/" && !attrs.endsWith("/")) stack.push(el);
  }
  return (root.c.find((x) => typeof x !== "string") as El) ?? root;
}

export const kids = (el: El | undefined, name?: string): El[] => (el ? (el.c.filter((x) => typeof x !== "string" && (!name || x.n === name)) as El[]) : []);

export const kid = (el: El | undefined, name: string): El | undefined => (el ? (el.c.find((x) => typeof x !== "string" && x.n === name) as El | undefined) : undefined);

/** Follow a path of child names: path(sheet, "sheetPr", "pageSetUpPr"). */
export function path(el: El | undefined, ...names: string[]): El | undefined {
  let cur = el;
  for (const n of names) cur = kid(cur, n);
  return cur;
}

/** All text inside an element. */
export function textOf(el: El | undefined): string {
  if (!el) return "";
  let out = "";
  for (const x of el.c) out += typeof x === "string" ? x : textOf(x);
  return out;
}

/** Every element with this name, at any depth. */
export function findAll(el: El | undefined, name: string, out: El[] = []): El[] {
  if (!el) return out;
  for (const x of el.c) {
    if (typeof x === "string") continue;
    if (x.n === name) out.push(x);
    findAll(x, name, out);
  }
  return out;
}

export const num = (v: string | undefined, fallback: number): number => {
  const n = v === undefined ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export const bool = (v: string | undefined, fallback = false): boolean => (v === undefined ? fallback : v === "1" || v === "true");
