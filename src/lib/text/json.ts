/**
 * A small JSON reader for the JSON formatter. Unlike JSON.parse, it keeps every number exactly as
 * written (so 12345678901234567890 and 1.0 survive) and keeps repeated keys, and it reports the
 * line and column of a mistake.
 */

export type JsonNode =
  | { t: "obj"; entries: [string, JsonNode][] }
  | { t: "arr"; items: JsonNode[] }
  | { t: "str"; raw: string }
  | { t: "num"; raw: string }
  | { t: "lit"; raw: "true" | "false" | "null" };

export class JsonError extends Error {
  constructor(
    message: string,
    public line: number,
    public column: number,
    public offset: number,
  ) {
    super(message);
  }
}

export function parseJson(text: string): JsonNode {
  let i = 0;
  const where = (at: number) => {
    const before = text.slice(0, at);
    const line = before.split("\n").length;
    return { line, column: at - before.lastIndexOf("\n") };
  };
  const fail = (msg: string, at = i): never => {
    const { line, column } = where(at);
    throw new JsonError(msg, line, column, at);
  };
  const show = (c: string | undefined) => (c === undefined ? "the end of the text" : c === "\n" ? "a line break" : `"${c}"`);
  const space = () => {
    while (i < text.length && " \t\n\r﻿".includes(text[i])) i++;
  };

  const value = (): JsonNode => {
    space();
    const c = text[i];
    if (c === "{") return object();
    if (c === "[") return array();
    if (c === '"') return { t: "str", raw: string() };
    if (c === "-" || (c >= "0" && c <= "9")) return number();
    for (const lit of ["true", "false", "null"] as const) if (text.startsWith(lit, i)) return (i += lit.length), { t: "lit", raw: lit };
    if (c === "'") return fail("Use double quotes \" around text, not single quotes");
    if (c === "}" || c === "]") return fail(`Expected a value but found ${show(c)}. Is there a comma too many before it?`);
    return fail(`Expected a value but found ${show(c)}`);
  };

  const object = (): JsonNode => {
    const entries: [string, JsonNode][] = [];
    i++;
    space();
    if (text[i] === "}") return i++, { t: "obj", entries };
    for (;;) {
      space();
      if (text[i] !== '"') return fail(text[i] === "}" ? "Remove the comma before }" : `Expected a key in double quotes but found ${show(text[i])}`);
      const key = string();
      space();
      if (text[i] !== ":") return fail(`Expected : after the key but found ${show(text[i])}`);
      i++;
      entries.push([key, value()]);
      space();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "}") return i++, { t: "obj", entries };
      return fail(`Expected , or } but found ${show(text[i])}. Is a comma missing?`);
    }
  };

  const array = (): JsonNode => {
    const items: JsonNode[] = [];
    i++;
    space();
    if (text[i] === "]") return i++, { t: "arr", items };
    for (;;) {
      items.push(value());
      space();
      if (text[i] === ",") {
        i++;
        space();
        if (text[i] === "]") return fail("Remove the comma before ]");
        continue;
      }
      if (text[i] === "]") return i++, { t: "arr", items };
      return fail(`Expected , or ] but found ${show(text[i])}. Is a comma missing?`);
    }
  };

  /** Returns the string with its quotes, exactly as written. */
  const string = (): string => {
    const start = i++;
    while (i < text.length) {
      const c = text[i];
      if (c === '"') return text.slice(start, ++i);
      if (c === "\\") {
        const e = text[i + 1];
        if (e === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail("\\u needs 4 hex digits", i);
          i += 6;
        } else if (e !== undefined && '"\\/bfnrt'.includes(e)) i += 2;
        else fail(`Unknown escape \\${e ?? ""}`, i);
        continue;
      }
      if (c < " ") fail(c === "\n" ? "Text can't run onto a new line. Close the quote or use \\n" : "Control characters must be escaped", i);
      i++;
    }
    return fail("This text is missing its closing quote", start);
  };

  const number = (): JsonNode => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) return fail("This isn't a valid number");
    i += m[0].length;
    if (/[\d.]/.test(text[i] ?? "")) fail("Numbers can't start with 0 or have a second dot");
    return { t: "num", raw: m[0] };
  };

  const root = value();
  space();
  if (i < text.length) fail(`Unexpected ${show(text[i])} after the end of the data`);
  return root;
}

export interface FormatOptions {
  /** Spaces per level, or "tab". 0 makes it one line. */
  indent: number | "tab";
  sortKeys: boolean;
}

/** Write a parsed value back out. Numbers and strings come out exactly as they went in. */
export function formatJson(node: JsonNode, o: FormatOptions): string {
  const unit = o.indent === "tab" ? "\t" : " ".repeat(o.indent);
  const nl = unit ? "\n" : "";
  const sep = unit ? ": " : ":";
  const out = (n: JsonNode, depth: number): string => {
    if (n.t !== "obj" && n.t !== "arr") return n.raw;
    const pad = unit.repeat(depth + 1);
    const end = unit.repeat(depth);
    if (n.t === "arr") return n.items.length ? `[${nl}${n.items.map((x) => pad + out(x, depth + 1)).join(`,${nl}`)}${nl}${end}]` : "[]";
    const entries = o.sortKeys ? [...n.entries].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) : n.entries;
    return entries.length ? `{${nl}${entries.map(([k, v]) => `${pad}${k}${sep}${out(v, depth + 1)}`).join(`,${nl}`)}${nl}${end}}` : "{}";
  };
  return out(node, 0);
}

/** Keys that appear twice in the same object, for a warning. */
export function duplicateKeys(node: JsonNode): string[] {
  const found = new Set<string>();
  const walk = (n: JsonNode) => {
    if (n.t === "arr") n.items.forEach(walk);
    if (n.t !== "obj") return;
    const seen = new Set<string>();
    for (const [k, v] of n.entries) {
      if (seen.has(k)) found.add(JSON.parse(k) as string);
      seen.add(k);
      walk(v);
    }
  };
  walk(node);
  return [...found];
}

/** How many values, and how deep the nesting goes. */
export function jsonSummary(node: JsonNode): { values: number; depth: number } {
  let values = 0;
  const walk = (n: JsonNode, d: number): number => {
    values++;
    if (n.t === "obj") return Math.max(d, ...n.entries.map(([, v]) => walk(v, d + 1)));
    if (n.t === "arr") return Math.max(d, ...n.items.map((v) => walk(v, d + 1)));
    return d;
  };
  const depth = walk(node, 0);
  return { values, depth };
}
