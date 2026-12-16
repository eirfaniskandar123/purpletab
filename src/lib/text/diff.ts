/**
 * Text compare: Myers' diff (the method git uses) over lines, then over words inside changed lines.
 */

export type Op = { t: "=" | "-" | "+"; a?: string; b?: string };

/** Past this many edits the search would take too much memory, so the middle is shown as one removed and one added block. */
export const EDIT_LIMIT = 4000;

/** The shortest list of keeps, removals and additions that turns a into b. Tokens are compared by key. */
export function diffTokens(a: readonly string[], b: readonly string[], key: (s: string) => string = (s) => s, limit = EDIT_LIMIT): Op[] & { rough?: boolean } {
  // Trim what's the same at both ends first: it's most of a typical edit and keeps the search small.
  let start = 0;
  while (start < a.length && start < b.length && key(a[start]) === key(b[start])) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && key(a[endA - 1]) === key(b[endB - 1])) {
    endA--;
    endB--;
  }
  const A = a.slice(start, endA).map(key);
  const B = b.slice(start, endB).map(key);
  const n = A.length;
  const m = B.length;
  const head: Op[] = a.slice(0, start).map((s, i) => ({ t: "=", a: s, b: b[i] }));
  const tail: Op[] = a.slice(endA).map((s, i) => ({ t: "=", a: s, b: b[endB + i] }));
  const mid: Op[] = [];
  let rough = false;
  if (!n) for (let j = 0; j < m; j++) mid.push({ t: "+", b: b[start + j] });
  else if (!m) for (let i = 0; i < n; i++) mid.push({ t: "-", a: a[start + i] });
  else {
    const max = n + m;
    const off = max;
    const v = new Int32Array(2 * max + 2);
    const trace: Int32Array[] = [];
    let found = false;
    for (let d = 0; d <= max && !found; d++) {
      if (d > limit) break;
      // Only diagonals -d..d matter in round d, so save just those (index k + d).
      trace.push(v.slice(off - d, off + d + 1));
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < n && y < m && A[x] === B[y]) {
          x++;
          y++;
        }
        v[off + k] = x;
        if (x >= n && y >= m) {
          found = true;
          break;
        }
      }
    }
    if (!found) {
      rough = true;
      for (let i = 0; i < n; i++) mid.push({ t: "-", a: a[start + i] });
      for (let j = 0; j < m; j++) mid.push({ t: "+", b: b[start + j] });
    }
    // Walk back through the saved rounds.
    let x = n;
    let y = m;
    const back: Op[] = [];
    for (let d = found ? trace.length - 1 : -1; d >= 0; d--) {
      const vd = trace[d];
      const k = x - y;
      const prevK = k === -d || (k !== d && vd[d + k - 1] < vd[d + k + 1]) ? k + 1 : k - 1;
      const px = vd[d + prevK];
      const py = px - prevK;
      while (x > px && y > py) back.push({ t: "=", a: a[start + --x], b: b[start + --y] });
      if (d > 0) {
        if (x === px) back.push({ t: "+", b: b[start + --y] });
        else back.push({ t: "-", a: a[start + --x] });
      }
    }
    if (found) mid.push(...back.reverse());
  }
  return Object.assign([...head, ...mid, ...tail], rough ? { rough } : {});
}

export interface DiffOptions {
  ignoreCase?: boolean;
  /** Treat runs of spaces as one and ignore spaces at the ends of a line. */
  ignoreSpace?: boolean;
}

const keyFor = (o: DiffOptions) => (s: string) => {
  let k = o.ignoreCase ? s.toLowerCase() : s;
  if (o.ignoreSpace) k = k.replace(/\s+/g, " ").trim();
  return k;
};

/** A row of the line view: the same, removed, added, or changed (a removed line paired with an added one). */
export interface Row {
  t: "=" | "-" | "+" | "~";
  a?: string;
  b?: string;
  /** Line numbers, from 1. */
  an?: number;
  bn?: number;
}

export const splitLines = (s: string) => (s === "" ? [] : s.replace(/\r\n?/g, "\n").split("\n"));

/** Line rows. `rough` is set when the texts were too different to match line by line. */
export function diffLines(a: string, b: string, o: DiffOptions = {}): Row[] & { rough?: boolean } {
  const ops = diffTokens(splitLines(a), splitLines(b), keyFor(o));
  const rows: Row[] & { rough?: boolean } = [];
  if (ops.rough) rows.rough = true;
  let an = 0;
  let bn = 0;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i].t === "=") {
      rows.push({ t: "=", a: ops[i].a, b: ops[i].b, an: ++an, bn: ++bn });
      continue;
    }
    const dels: string[] = [];
    const adds: string[] = [];
    while (i < ops.length && ops[i].t !== "=") {
      if (ops[i].t === "-") dels.push(ops[i].a!);
      else adds.push(ops[i].b!);
      i++;
    }
    i--;
    for (let j = 0; j < Math.max(dels.length, adds.length); j++) {
      if (j < dels.length && j < adds.length) rows.push({ t: "~", a: dels[j], b: adds[j], an: ++an, bn: ++bn });
      else if (j < dels.length) rows.push({ t: "-", a: dels[j], an: ++an });
      else rows.push({ t: "+", b: adds[j], bn: ++bn });
    }
  }
  return rows;
}

export type Part = { t: "=" | "-" | "+"; s: string };

const words = (s: string) => s.match(/\s+|[\p{L}\p{M}\p{N}_'’-]+|[^\s\p{L}\p{M}\p{N}]/gu) ?? [];

/** The words that changed inside a changed line: the old line, the new line, and both merged into one. */
export function diffWords(a: string, b: string, o: DiffOptions = {}): { left: Part[]; right: Part[]; merged: Part[] } {
  const key = (s: string) => (o.ignoreSpace && /^\s+$/.test(s) ? " " : o.ignoreCase ? s.toLowerCase() : s);
  const ops = diffTokens(words(a), words(b), key);
  const left: Part[] = [];
  const right: Part[] = [];
  const merged: Part[] = [];
  const push = (list: Part[], t: Part["t"], s: string) => {
    const last = list.at(-1);
    if (last && last.t === t) last.s += s;
    else list.push({ t, s });
  };
  for (const op of ops) {
    if (op.t === "=") {
      push(left, "=", op.a!);
      push(right, "=", op.b!);
      push(merged, "=", op.b!);
    } else if (op.t === "-") {
      push(left, "-", op.a!);
      push(merged, "-", op.a!);
    } else {
      push(right, "+", op.b!);
      push(merged, "+", op.b!);
    }
  }
  return { left: joinChanges(left), right: joinChanges(right), merged: joinChanges(merged) };
}

/**
 * Changed words with only spaces between them read as one change: "Shipping costs are" is marked once,
 * not three times. Spaces between two removals join the removal, and the same for additions.
 */
function joinChanges(parts: Part[]): Part[] {
  const out: Part[] = [];
  let i = 0;
  while (i < parts.length) {
    if (parts[i].t === "=") {
      out.push(parts[i++]);
      continue;
    }
    let del = "";
    let add = "";
    let waitDel = "";
    let waitAdd = "";
    for (; i < parts.length; i++) {
      const p = parts[i];
      if (p.t === "-") {
        del += waitDel + p.s;
        waitDel = "";
      } else if (p.t === "+") {
        add += waitAdd + p.s;
        waitAdd = "";
      } else if (/^\s+$/.test(p.s) && i + 1 < parts.length && parts[i + 1].t !== "=") {
        if (del) waitDel += p.s;
        if (add) waitAdd += p.s;
        if (!del && !add) out.push(p);
      } else break;
    }
    if (del) out.push({ t: "-", s: del });
    if (add) out.push({ t: "+", s: add });
  }
  return out;
}

export function countRows(rows: Row[]) {
  const c = { added: 0, removed: 0, changed: 0, same: 0 };
  for (const r of rows) {
    if (r.t === "+") c.added++;
    else if (r.t === "-") c.removed++;
    else if (r.t === "~") c.changed++;
    else c.same++;
  }
  return c;
}

/** A standard unified diff (as from `diff -u` or git), with 3 lines of context round each change. */
export function unifiedDiff(rows: Row[], names: [string, string] = ["Original", "Changed"], context = 3): string {
  type L = { s: " " | "-" | "+"; text: string; an?: number; bn?: number };
  // Put additions after their removals, as diff -u does.
  const out: L[] = [];
  const pendingAdds: L[] = [];
  for (const r of rows) {
    if (r.t === "=") {
      out.push(...pendingAdds.splice(0));
      out.push({ s: " ", text: r.a!, an: r.an, bn: r.bn });
    } else {
      if (r.t === "-" || r.t === "~") out.push({ s: "-", text: r.a!, an: r.an });
      if (r.t === "+" || r.t === "~") pendingAdds.push({ s: "+", text: r.b!, bn: r.bn });
    }
  }
  out.push(...pendingAdds);
  if (!out.some((l) => l.s !== " ")) return "";
  // Keep each line that is within `context` lines of a change.
  const keep = new Array<boolean>(out.length).fill(false);
  out.forEach((l, i) => {
    if (l.s === " ") return;
    for (let j = Math.max(0, i - context); j <= Math.min(out.length - 1, i + context); j++) keep[j] = true;
  });
  const text = [`--- ${names[0]}`, `+++ ${names[1]}`];
  // Lines of each file before position i, for the hunk headers.
  const aBefore: number[] = [0];
  const bBefore: number[] = [0];
  out.forEach((l, i) => {
    aBefore[i + 1] = aBefore[i] + (l.s !== "+" ? 1 : 0);
    bBefore[i + 1] = bBefore[i] + (l.s !== "-" ? 1 : 0);
  });
  let i = 0;
  while (i < out.length) {
    if (!keep[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && keep[j]) j++;
    const hunk = out.slice(i, j);
    // Line numbers for the hunk header: where it starts in each file, and how many lines it covers.
    const aLines = hunk.filter((l) => l.s !== "+");
    const bLines = hunk.filter((l) => l.s !== "-");
    const aStart = aBefore[i] + (aLines.length ? 1 : 0);
    const bStart = bBefore[i] + (bLines.length ? 1 : 0);
    text.push(`@@ -${aStart},${aLines.length} +${bStart},${bLines.length} @@`);
    for (const l of hunk) text.push(l.s + l.text);
    i = j;
  }
  return text.join("\n") + "\n";
}
