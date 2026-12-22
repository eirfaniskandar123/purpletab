/**
 * Taking rows out of a workbook the way Excel does: everything below moves up, and everything that points at a
 * moved row follows it. That covers formulas on every sheet, names, merged cells, colour rules, drop-downs, links,
 * notes, pictures, charts and tables. When a sheet has something that can't be followed safely, `rowGuard` says so
 * and no rows are taken out.
 */
import type JSZip from "jszip";
import { areaOf, attr, colName, esc, join, sheetData, type SheetTable, tagRe } from "@/lib/match/table";
import { cellRef, colIndex } from "@/lib/sheet/types";
import { decode, kids, parseXml } from "@/lib/sheet/xml";

/* ---------- formulas ---------- */

/**
 * Text, errors, references (with their sheet), [table columns], names and numbers. Only references are of interest,
 * and the others are matched so that A1 inside a text or a name isn't taken for one.
 */
const TOKEN =
  /"(?:[^"]|"")*"|#(?:REF!|N\/A|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|SPILL!|CALC!)|((?:'(?:[^']|'')+'|(?:\[[^\]]*\])?[\p{L}_\\][\p{L}\p{N}_.\\]*(?::[\p{L}_\\][\p{L}\p{N}_.\\]*)?)!)?(\$?[A-Za-z]{1,3}\$?\d{1,7}(?::\$?[A-Za-z]{1,3}\$?\d{1,7})?|\$?\d{1,7}:\$?\d{1,7}|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3})(?![\p{L}\p{N}_.(![])|\[(?:[^[\]]|\[[^[\]]*\])*\]|[\p{L}_\\][\p{L}\p{N}_.\\?]*|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/gu;

/** Goes through a formula's references. `swap` gets the sheet it names, or null, and gives the new text. */
export function eachRef(formula: string, swap: (sheet: string | null, ref: string) => string): string {
  return formula.replace(TOKEN, (all, sheet: string | undefined, ref: string | undefined) => {
    if (!ref) return all;
    // Names such as ZZZ1 look like a cell, but there's no such column.
    if (ref.split(":").some((x) => /[a-z]/i.test(x) && colIndex(x.replace(/[^a-z]/gi, "")) > 16383)) return all;
    const name = sheet?.slice(0, -1);
    const plain = name == null ? null : name.startsWith("'") ? name.slice(1, -1).replace(/''/g, "'") : name;
    return (sheet ?? "") + swap(plain, ref);
  });
}

/** A formula filled down or across from its first cell. */
export function moveFormula(formula: string, dr: number, dc: number): string {
  const one = (x: string) => {
    const m = /^(\$?)([A-Za-z]*)(\$?)(\d*)$/.exec(x)!;
    // For whole rows ($3:$4), the first $ belongs to the row.
    const [c, r] = m[2] ? [m[1] ? m[2] : colName(colIndex(m[2]) + dc), m[4] && (m[3] ? m[4] : String(Number(m[4]) + dr))] : ["", m[1] ? m[4] : String(Number(m[4]) + dr)];
    return `${m[1]}${c}${m[3]}${r}`;
  };
  return eachRef(formula, (_, ref) => ref.split(":").map(one).join(":"));
}

/** Where each row goes. */
export class RowMap {
  private gone: number[];
  constructor(rows: Iterable<number>) {
    this.gone = [...new Set(rows)].sort((a, b) => a - b);
  }
  /** How many rows are taken out above this one. */
  private above(r: number): number {
    let [lo, hi] = [0, this.gone.length];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.gone[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  has(r: number): boolean {
    return this.gone[this.above(r)] === r;
  }
  /** The row's new number. For a row that's gone, the one that takes its place. */
  to(r: number): number {
    return r - this.above(r);
  }
  /** What's left of some rows, or null when they're all gone. */
  span(a: number, b: number): [number, number] | null {
    const [x, y] = [this.to(a), b + 1 - this.above(b + 1) - 1];
    return x <= y ? [x, y] : null;
  }
  /** "B3:D7" in its new place, or null. Works for $B$3, 3:4 and B:B too. */
  ref(ref: string): string | null {
    const [p, q] = ref.split(":").map((x) => /^(\$?[A-Za-z]*\$?)(\d*)$/.exec(x)!);
    if (!p[2]) return ref;
    const s = this.span(...((q ? [Number(p[2]), Number(q[2])].sort((a, b) => a - b) : [Number(p[2]), Number(p[2])]) as [number, number]));
    if (!s) return null;
    return q ? `${p[1]}${s[0]}:${q[1]}${s[1]}` : `${p[1]}${s[0]}`;
  }
  /**
   * A reference in a colour rule or a drop-down. $B$3 is a place, but B3 is counted from the rule's first cell, so it
   * moves by as much as that cell does.
   */
  rule(ref: string, by: number): string | null {
    const ends = ref.split(":").map((x) => /^(\$?[A-Za-z]*)(\$?)(\d*)$/.exec(x)!);
    // In $3:$4 the first $ is the row's.
    const fixed = ends.map((m) => !!m[2] || m[1] === "$");
    if (!ends[0][3] || fixed.every(Boolean)) return this.ref(ref);
    if (fixed.every((x) => !x) && by === 0) return ref;
    return ends.map((m, i) => `${m[1]}${m[2]}${Math.max(1, fixed[i] ? this.to(Number(m[3])) : Number(m[3]) + by)}`).join(":");
  }
  /** A list of areas, as colour rules and drop-downs have. */
  list(sqref: string): string {
    return sqref
      .split(/\s+/)
      .flatMap((x) => this.ref(x)?.replace(/^([A-Z]+\d+):\1$/, "$1") ?? [])
      .join(" ");
  }
}

/* ---------- the file ---------- */

/** The first row of a list of areas. */
const topOf = (sqref: string) => Math.min(...sqref.split(/\s+/).map((x) => areaOf(x.replace(/\$/g, ""))?.r1 ?? 1));
/** How far a rule's first cell moves. */
const shiftOf = (map: RowMap, sqref: string) => topOf(map.list(sqref)) - topOf(sqref);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const setAttr = (attrs: string, name: string, v: string) => attrs.replace(new RegExp(`(\\s${name}\\s*=\\s*)(?:"[^"]*"|'[^']*')`), (_, a: string) => `${a}"${v}"`);

interface Rel {
  type: string;
  path: string;
}
async function relsOf(zip: JSZip, part: string): Promise<Rel[]> {
  const dir = part.slice(0, part.lastIndexOf("/") + 1);
  const x = await zip.file(`${dir}_rels/${part.slice(dir.length)}.rels`)?.async("string");
  return x ? kids(parseXml(x), "Relationship").flatMap((r) => (r.a.TargetMode === "External" ? [] : [{ type: (r.a.Type ?? "").split("/").pop() ?? "", path: join(dir, r.a.Target ?? "") }])) : [];
}

const BLOCKS: [RegExp, string][] = [
  [/^threadedComment$/, "comments with replies"],
  [/^pivotTable$/, "a pivot table"],
  [/^(slicer|timeline)$/i, "slicers"],
  [/^(ctrlProp|control|oleObject)$/, "buttons or objects"],
];
/** One of the sheet's tables. A table keeps its heading, its total row and at least one row between them. */
export interface TableArea {
  c1: number;
  c2: number;
  /** The heading row, or 0. */
  head: number;
  first: number;
  last: number;
  /** The total row, or 0. */
  total: number;
}
export interface Guard {
  /** What stops rows from being taken out, in a few words, or null when they can be. */
  why: string | null;
  tables: TableArea[];
}
/** Looks for things on a sheet that limit what may be changed. */
export async function rowGuard(bytes: Uint8Array | null, sheet: Pick<SheetTable, "path">): Promise<Guard> {
  if (!bytes) return { why: null, tables: [] };
  const { default: Zip } = await import("jszip");
  const zip = await Zip.loadAsync(bytes);
  const rels = await relsOf(zip, sheet.path!);
  const xml = (await zip.file(sheet.path!)?.async("string")) ?? "";
  const tables: TableArea[] = [];
  for (const r of rels) {
    if (r.type !== "table") continue;
    const attrs = /<(?:[\w.-]+:)?table\b([^>]*)>/.exec((await zip.file(r.path)?.async("string")) ?? "")?.[1] ?? "";
    const a = areaOf(attr(attrs, "ref") ?? "");
    if (!a) continue;
    const [head, total] = [attr(attrs, "headerRowCount") !== "0", Number(attr(attrs, "totalsRowCount") ?? 0) > 0];
    tables.push({ c1: a.c1, c2: a.c2, head: head ? a.r1 : 0, first: a.r1 + (head ? 1 : 0), last: a.r2 - (total ? 1 : 0), total: total ? a.r2 : 0 });
  }
  return { why: blocked(rels, xml), tables };
}
function blocked(rels: Rel[], xml: string): string | null {
  for (const r of rels) for (const [re, what] of BLOCKS) if (re.test(r.type)) return what;
  if (/\st="dataTable"/.test(xml)) return "a what-if table";
  for (const m of xml.matchAll(/<(?:[\w.-]+:)?f\s([^>]*\bt="array"[^>]*)>/g)) if (/:/.test(attr(m[1], "ref") ?? "")) return "a formula that fills several cells";
  if (/<(?:[\w.-]+:)?(?:scenarios|customSheetViews)\b/.test(xml)) return "saved scenarios or views";
  return null;
}

export interface Removed {
  bytes: Uint8Array;
  /** Formulas that pointed at a row that's gone. They'd show #REF!. */
  lost: number;
  /** Formulas with INDIRECT or OFFSET, which find their cells while they run. */
  loose: number;
  /** All formulas in the file. */
  formulas: number;
}

/** Takes rows out of one sheet of a file. With no rows, it only makes Excel work out the formulas again. */
export async function removeRows(bytes: Uint8Array, sheet: Pick<SheetTable, "path">, rows: number[]): Promise<Removed> {
  const { default: Zip } = await import("jszip");
  const zip = await Zip.loadAsync(bytes);
  const read = async (p: string) => (await zip.file(p)?.async("string")) ?? "";
  const map = new RowMap(rows);
  const wbXml = await read("xl/workbook.xml");
  const wbRels = kids(parseXml(await read("xl/_rels/workbook.xml.rels")), "Relationship");
  const pathOf = new Map(wbRels.map((r) => [r.a.Id, join("xl/", r.a.Target ?? "")]));
  const sheets = kids(kids(parseXml(wbXml), "sheets")[0], "sheet").map((s) => ({ name: s.a.name ?? "", path: pathOf.get(s.a.id) ?? "" }));
  const mine = sheets.find((s) => s.path === sheet.path)?.name ?? "";
  const out: Removed = { bytes, lost: 0, loose: 0, formulas: 0 };

  /**
   * A formula with its references moved. `here` says it's on the sheet itself, so A1 means this sheet's A1. `by` is
   * for a rule or a name, where A1 without $ is counted from another cell, and says how far that cell moves.
   */
  const moved = (f: string, here: boolean, count = true, by?: number): string => {
    let gone = false;
    const next = eachRef(f, (name, ref) => {
      if (name == null ? !here : !same(name, mine)) return ref;
      const to = by == null ? map.ref(ref) : map.rule(ref, by);
      if (to == null) gone = true;
      return to ?? "#REF!";
    });
    if (count && gone) out.lost++;
    return next;
  };
  const movedXml = (f: string, here: boolean, by?: number) => esc(moved(decode(f), here, false, by));

  for (const s of sheets) {
    const xml = await read(s.path);
    const at = xml && sheetData(xml);
    if (!at) continue;
    if (!rows.length) {
      out.formulas += xml.slice(at.from, at.to).match(/<(?:[\w.-]+:)?f[\s/>]/g)?.length ?? 0;
      continue;
    }
    const here = s.path === sheet.path;
    const { p } = at;
    let inner = xml.slice(at.from, at.to);
    let [top, tail] = [xml.slice(0, at.from), xml.slice(at.to)];
    // When the first row of a merged cell goes, what it says moves to the first row that's left.
    const carry = new Map<number, { c: number; to: number; xml?: string }[]>();
    if (here)
      for (const m of tail.matchAll(new RegExp(`<${p}mergeCell\\s([^>]*?)/?>`, "g"))) {
        const a = areaOf(attr(m[1], "ref") ?? "");
        if (!a || !map.has(a.r1)) continue;
        let to = a.r1 + 1;
        while (to <= a.r2 && map.has(to)) to++;
        if (to <= a.r2) carry.set(a.r1, [...(carry.get(a.r1) ?? []), { c: a.c1, to }]);
      }
    const taken = [...carry.values()].flat();
    const fTag = new RegExp(`<${p}f(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${p}f>)`);
    if (inner.includes(`<${p}f`)) {
      // A formula filled down is written once. The first cell's text is needed for the others.
      const first = new Map<string, { f: string; r: number; c: number }>();
      let r = 0;
      const cellOf = (attrs: string, col: number) => cellRef(attr(attrs, "r") ?? "") ?? { r: r - 1, c: col };
      const cell = (all: string, attrs: string, body: string | undefined, col: number) => {
        const m = body ? fTag.exec(body) : null;
        if (!m) return all;
        const { c } = cellOf(attrs, col);
        const gone = here && map.has(r) && !carry.get(r)?.some((x) => x.c === c);
        const fa = m[1] ?? "";
        let f = decode(m[2] ?? "");
        let keep = fa;
        if (attr(fa, "t") === "shared") {
          const id = attr(fa, "si") ?? "";
          const was = first.get(id);
          if (f) first.set(id, { f, r, c });
          else if (was) f = moveFormula(was.f, r - was.r, c - was.c);
          keep = "";
        }
        if (!gone) {
          out.formulas++;
          if (/\b(INDIRECT|OFFSET)\s*\(/i.test(f)) out.loose++;
          f = moved(f, here);
          if (here && attr(keep, "ref")) keep = setAttr(keep, "ref", map.ref(attr(keep, "ref")!) ?? "");
        }
        return all.replace(m[0], () => `<${p}f${keep}>${esc(f)}</${p}f>`);
      };
      const cells = tagRe(p, "c");
      inner = inner.replace(tagRe(p, "row"), (all, attrs: string, body: string | undefined) => {
        r = Number(attr(attrs, "r")) || r + 1;
        if (!body?.includes(`<${p}f`)) return all;
        let col = -1;
        const next = body.replace(cells, (x: string, a: string, b: string | undefined) => cell(x, a, b, ++col));
        return all.replace(body, () => next);
      });
    }
    if (here) {
      let r = 0;
      const cells = tagRe(p, "c");
      const at = (attrs: string, i: number) => cellRef(attr(attrs, "r") ?? "")?.c ?? i;
      inner = inner.replace(tagRe(p, "row"), (all, attrs: string, body: string | undefined) => {
        r = Number(attr(attrs, "r")) || r + 1;
        if (map.has(r)) {
          const want = carry.get(r);
          if (want && body) [...body.matchAll(cells)].forEach((m, i) => { for (const x of want) if (x.c === at(m[1], i)) x.xml = m[0]; });
          return "";
        }
        for (const x of taken) {
          if (x.to !== r || !x.xml) continue;
          const cell = x.xml.replace(/(\sr=")[A-Za-z]+\d+"/, `$1${colName(x.c)}${r}"`);
          let [i, done] = [-1, false];
          const next = (body ?? "").replace(cells, (old: string, a: string) => {
            const c = at(a, ++i);
            if (done || c < x.c) return old;
            done = true;
            return c === x.c ? cell : cell + old;
          });
          body = done ? next : next + cell;
        }
        const to = map.to(r);
        const a = attr(attrs, "r") ? setAttr(attrs, "r", String(to)) : ` r="${to}"${attrs}`;
        const next = body?.replace(new RegExp(`(<${p}c\\s[^>]*?\\br=")([A-Za-z]+)\\d+"`, "g"), (_, x: string, c: string) => `${x}${c}${to}"`);
        return next == null ? `<${p}row${a}/>` : `<${p}row${a}>${next}</${p}row>`;
      });
      top = top.replace(new RegExp(`<${p}dimension\\b[^>]*?(?:/>|></${p}dimension>)`), "").replace(new RegExp(`<${p}selection\\b[^>]*>`, "g"), (x) => x.replace(/\s(?:activeCell|sqref|activeCellId)="[^"]*"/g, ""));
      tail = moveTail(tail, p, map, (f, by) => movedXml(f, true, by));
    } else {
      tail = tail
        .replace(new RegExp(`(<${p}(?:formula|formula1|formula2)>)([^<]*)(</)`, "g"), (_, a: string, f: string, b: string) => a + movedXml(f, false, 0) + b)
        // Only a small chart in a cell names its cells outright. The newer rules count from their first cell.
        .replace(/<x14:sparkline\b[\s\S]*?<\/x14:sparkline>|<xm:f>[^<]*<\/xm:f>/g, (x) => x.replace(/(<xm:f>)([^<]*)/, (_, a: string, f: string) => a + movedXml(f, false, x.startsWith("<x14") ? undefined : 0)));
    }
    // Links to a place in this file.
    tail = tail.replace(/(<(?:[\w.-]+:)?hyperlink\s[^>]*?\slocation=")([^"]*)"/g, (_, a: string, f: string) => `${a}${movedXml(f.replace(/^#/, ""), here)}"`);
    zip.file(s.path, top + inner + tail);
  }

  if (rows.length) {
    for (const rel of await relsOf(zip, sheet.path!)) {
      if (rel.type === "comments") zip.file(rel.path, (await read(rel.path)).replace(/<((?:[\w.-]+:)?)comment\s([^>]*)>[\s\S]*?<\/\1comment>/g, (all, _, attrs: string) => { const to = map.ref(attr(attrs, "ref") ?? "A1"); return to ? all.replace(/\bref="[^"]*"/, `ref="${to}"`) : ""; }));
      if (rel.type === "vmlDrawing") zip.file(rel.path, moveVml(await read(rel.path), map));
      if (rel.type === "drawing") zip.file(rel.path, (await read(rel.path)).replace(/(<(?:[\w.-]+:)?row>)(\d+)(<\/)/g, (_, a: string, r: string, b: string) => a + (map.to(Number(r) + 1) - 1) + b));
      if (rel.type === "table") zip.file(rel.path, moveTable(await read(rel.path), map, (f) => movedXml(f, true)));
    }
    // Charts anywhere in the file, and pivot tables that read this sheet.
    for (const path of Object.keys(zip.files)) {
      if (/^xl\/charts\/chart[^/]*\.xml$/i.test(path)) zip.file(path, (await read(path)).replace(/(<(c|c15|cx):f(?:\s[^>]*)?>)([^<]*)(<\/\2:f>)/g, (_, a: string, _p: string, f: string, b: string) => a + movedXml(f, false) + b));
      if (/^xl\/pivotCache\/pivotCacheDefinition\d*\.xml$/i.test(path))
        zip.file(path, (await read(path)).replace(/<((?:[\w.-]+:)?)worksheetSource\s([^>]*?)(\/?)>/g, (all, q: string, attrs: string, end: string) => {
          const ref = attr(attrs, "ref");
          if (!ref || !same(decode(attr(attrs, "sheet") ?? ""), mine)) return all;
          return `<${q}worksheetSource${setAttr(` ${attrs}`, "ref", map.ref(ref) ?? ref)}${end}>`;
        }));
    }
  }

  let wb = wbXml.replace(/(<((?:[\w.-]+:)?)definedName\s[^>]*>)([^<]*)(<\/)/g, (_, a: string, _p: string, f: string, b: string) => a + movedXml(f, false, 0) + b);
  if (out.formulas) {
    // Excel works everything out again when the file opens, so no old total is left showing.
    const p = /<((?:[\w.-]+:)?)workbook\b/.exec(wb)?.[1] ?? "";
    const calc = new RegExp(`<${p}calcPr\\b([^>]*?)/?>`).exec(wb);
    if (calc) wb = wb.replace(calc[0], () => `<${p}calcPr${calc[1].replace(/\sfullCalcOnLoad="[^"]*"/, "")} fullCalcOnLoad="1"/>`);
    else {
      const end = [`</${p}definedNames>`, `</${p}externalReferences>`, `</${p}functionGroups>`, `</${p}sheets>`].find((t) => wb.includes(t));
      if (end) wb = wb.replace(end, () => `${end}<${p}calcPr fullCalcOnLoad="1"/>`);
    }
  }
  zip.file("xl/workbook.xml", wb);
  // Excel's list of the formulas is out of date now, and Excel refuses a file where it doesn't match.
  if (zip.file("xl/calcChain.xml")) {
    zip.remove("xl/calcChain.xml");
    zip.file("xl/_rels/workbook.xml.rels", (await read("xl/_rels/workbook.xml.rels")).replace(/<Relationship\s[^>]*calcChain[^>]*\/>/g, ""));
    zip.file("[Content_Types].xml", (await read("[Content_Types].xml")).replace(/<Override\s[^>]*calcChain[^>]*\/>/g, ""));
  }
  out.bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return out;
}

/** What comes after the rows in a sheet: merged cells, colour rules, drop-downs, links, filters and page breaks. */
function moveTail(tail: string, p: string, map: RowMap, formula: (f: string, by?: number) => string): string {
  const list = (tag: string, one: string, from: string, fix: (attrs: string) => string | null) =>
    from.replace(new RegExp(`<${p}${tag}\\b([^>]*)>([\\s\\S]*?)</${p}${tag}>`, "g"), (_, attrs: string, body: string) => {
      let n = 0;
      const next = body.replace(new RegExp(`<${p}${one}\\b((?:"[^"]*"|[^>"])*?)(?:/>|>([\\s\\S]*?)</${p}${one}>)`, "g"), (_x, a: string, b: string | undefined) => {
        const to = fix(a);
        if (to == null) return "";
        n++;
        return b == null ? `<${p}${one}${to}/>` : `<${p}${one}${to}>${b}</${p}${one}>`;
      });
      return n ? `<${p}${tag}${setAttr(attrs, "count", String(n))}>${next}</${p}${tag}>` : "";
    });
  const byRef = (name: string) => (attrs: string) => {
    const to = map.list(attr(attrs, name) ?? "");
    return to ? setAttr(attrs, name, to) : null;
  };
  // Rules come first, while they still have their old places.
  const inside = (body: string, sqref: string) => {
    if (!map.list(sqref)) return body;
    const by = shiftOf(map, sqref);
    return body
      .replace(new RegExp(`(<(?:${p}(?:formula|formula1|formula2)|xm:f)>)([^<]*)(</)`, "g"), (_, a: string, f: string, b: string) => a + formula(f, by) + b)
      .replace(new RegExp(`(<${p}cfvo\\s[^>]*?\\sval=")([^"]*[A-Za-z][^"]*)"`, "g"), (_, a: string, f: string) => `${a}${formula(f, by)}"`);
  };
  let t = tail.replace(new RegExp(`(<${p}(?:conditionalFormatting|dataValidation)\\s((?:"[^"]*"|[^>"])*?)(?<!/)>)([\\s\\S]*?)(?=</${p}(?:conditionalFormatting|dataValidation)>)`, "g"), (_, open: string, attrs: string, body: string) => open + inside(body, attr(` ${attrs}`, "sqref") ?? "A1"));
  t = moveNew(t, map, inside, formula);
  t = list("mergeCells", "mergeCell", t, (attrs) => {
    const to = map.ref(attr(attrs, "ref") ?? "");
    const area = to && areaOf(to);
    // One cell left isn't merged any more.
    return area && (area.r1 !== area.r2 || area.c1 !== area.c2) ? setAttr(attrs, "ref", to) : null;
  });
  t = list("dataValidations", "dataValidation", t, byRef("sqref"));
  t = list("hyperlinks", "hyperlink", t, byRef("ref"));
  t = list("protectedRanges", "protectedRange", t, byRef("sqref"));
  t = list("ignoredErrors", "ignoredError", t, byRef("sqref"));
  t = list("rowBreaks", "brk", t, (attrs) => setAttr(attrs, "id", String(map.to(Number(attr(attrs, "id") ?? 0) + 1) - 1)));
  t = t.replace(new RegExp(`<${p}rowBreaks\\b([^>]*)>([\\s\\S]*?)</${p}rowBreaks>`), (_, attrs: string, body: string) => {
    const seen = new Set<string>();
    const kept = [...body.matchAll(new RegExp(`<${p}brk\\b([^>]*?)/?>`, "g"))].filter((m) => {
      const id = attr(m[1], "id") ?? "0";
      return id !== "0" && !seen.has(id) && !!seen.add(id);
    });
    const byHand = kept.filter((m) => /\sman="(1|true)"/.test(m[1])).length;
    return kept.length ? `<${p}rowBreaks${setAttr(setAttr(attrs, "count", String(kept.length)), "manualBreakCount", String(byHand))}>${kept.map((m) => m[0]).join("")}</${p}rowBreaks>` : "";
  });
  t = t.replace(new RegExp(`<${p}conditionalFormatting\\b([^>]*)>([\\s\\S]*?)</${p}conditionalFormatting>`, "g"), (_, attrs: string, body: string) => {
    const to = map.list(attr(attrs, "sqref") ?? "");
    return to ? `<${p}conditionalFormatting${setAttr(attrs, "sqref", to)}>${body}</${p}conditionalFormatting>` : "";
  });
  return moveFilter(t, p, map);
}
/** Small charts in cells, and the newer kinds of rule. They sit at the very end and name their cells in a tag. */
function moveNew(tail: string, map: RowMap, inside: (body: string, sqref: string) => string, formula: (f: string) => string): string {
  let some = false;
  const t = tail.replace(/<x14:(sparkline|conditionalFormatting|dataValidation)(?=[\s>])[^>]*>[\s\S]*?<\/x14:\1>/g, (all, tag: string) => {
    const sqref = /<xm:sqref>([^<]*)</.exec(all)?.[1] ?? "";
    const to = map.list(sqref);
    some = true;
    if (!to) return "";
    const next = tag === "sparkline" ? all.replace(/(<xm:f>)([^<]*)/, (_, a: string, f: string) => a + formula(f)) : inside(all, sqref);
    return next.replace(`<xm:sqref>${sqref}<`, () => `<xm:sqref>${to}<`);
  });
  if (!some) return tail;
  return t
    .replace(/<x14:sparklineGroup\b(?:(?!<\/x14:sparklineGroup>)[\s\S])*?<x14:sparklines>\s*<\/x14:sparklines>\s*<\/x14:sparklineGroup>/g, "")
    .replace(/(<x14:dataValidations\b[^>]*?\scount=")\d+("[^>]*>)([\s\S]*?)(?=<\/x14:dataValidations>)/g, (_, a: string, b: string, body: string) => a + (body.match(/<x14:dataValidation[\s>]/g)?.length ?? 0) + b + body)
    .replace(/<x14:(sparklineGroups|conditionalFormattings|dataValidations)\b[^>]*>\s*<\/x14:\1>/g, "")
    .replace(/<((?:[\w.-]+:)?)ext\b[^>]*>\s*<\/\1ext>/g, "")
    .replace(/<((?:[\w.-]+:)?)extLst\b[^>]*>\s*<\/\1extLst>/g, "");
}
const moveFilter = (t: string, p: string, map: RowMap) =>
  t.replace(new RegExp(`<${p}(autoFilter|sortState|sortCondition)\\b([^>]*?)(/?)>`, "g"), (all, tag: string, attrs: string, end: string) => {
    const to = map.ref(attr(attrs, "ref") ?? "A1");
    return to ? `<${p}${tag}${setAttr(attrs, "ref", to)}${end}>` : all;
  });

function moveTable(xml: string, map: RowMap, formula: (f: string) => string): string {
  const p = /<((?:[\w.-]+:)?)table\b/.exec(xml)?.[1] ?? "";
  return moveFilter(xml, p, map)
    .replace(new RegExp(`<${p}table\\b([^>]*)>`), (all, attrs: string) => {
      const to = map.ref(attr(attrs, "ref") ?? "A1");
      return to ? `<${p}table${setAttr(attrs, "ref", to)}>` : all;
    })
    .replace(new RegExp(`(<${p}(?:calculatedColumnFormula|totalsRowFormula)(?:\\s[^>]*)?>)([^<]*)(</)`, "g"), (_, a: string, f: string, b: string) => a + formula(f) + b);
}

/** Notes are drawn by an old kind of file, which counts rows from 0. */
function moveVml(xml: string, map: RowMap): string {
  return xml.replace(/<v:shape\b(?!type)[\s\S]*?<\/v:shape>/g, (shape) => {
    const row = /<x:Row>\s*(\d+)\s*<\/x:Row>/.exec(shape);
    if (!row) return shape;
    const r = Number(row[1]) + 1;
    if (map.has(r)) return "";
    const by = map.to(r) - r;
    return shape
      .replace(row[0], `<x:Row>${r + by - 1}</x:Row>`)
      .replace(/<x:Anchor>([^<]*)<\/x:Anchor>/, (_, a: string) => {
        // Left column, offset, top row, offset, right column, offset, bottom row, offset.
        const n = a.split(",").map((x) => Number(x.trim()));
        if (n.length !== 8 || n.some((x) => !Number.isFinite(x))) return `<x:Anchor>${a}</x:Anchor>`;
        n[2] = Math.max(0, n[2] + by);
        n[6] = Math.max(1, n[6] + by);
        return `<x:Anchor>${n.join(", ")}</x:Anchor>`;
      });
  });
}
