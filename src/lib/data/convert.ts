import { isSafeNumber, type Table } from "./csv";

/* ---------------- CSV to JSON ---------------- */

export interface JsonOptions {
  /** Objects with the headers as keys, or arrays with the headers as the first array. */
  shape: "objects" | "arrays";
  /** Turn numbers and true/false into JSON numbers and booleans, and empty cells into null. */
  types: boolean;
  /** 0 writes each row on one line. */
  indent: 0 | 2;
}

/** One cell as JSON text. Numbers are written exactly as typed, so 1.50 stays 1.50. */
export function jsonCell(cell: string, types: boolean): string {
  if (types) {
    if (cell === "") return "null";
    if (isSafeNumber(cell)) return cell;
    const low = cell.toLowerCase();
    if (low === "true" || low === "false") return low;
  }
  return JSON.stringify(cell);
}

/** Builds the JSON as text rather than with JSON.stringify, so large numbers aren't rounded. */
export function tableToJson(t: Table, o: JsonOptions): string {
  const pad = o.indent ? " ".repeat(o.indent) : "";
  const keys = t.headers.map((h) => JSON.stringify(h));
  const sep = o.indent ? ": " : ":";
  const items =
    o.shape === "objects"
      ? t.rows.map((r) =>
          o.indent
            ? `${pad}{\n${keys.map((k, i) => `${pad}${pad}${k}${sep}${jsonCell(r[i] ?? "", o.types)}`).join(",\n")}\n${pad}}`
            : `${pad}{${keys.map((k, i) => `${k}${sep}${jsonCell(r[i] ?? "", o.types)}`).join(",")}}`,
        )
      : [`${pad}[${keys.join(", ")}]`, ...t.rows.map((r) => `${pad}[${r.map((c) => jsonCell(c, o.types)).join(", ")}]`)];
  if (o.shape === "objects" && !t.rows.length) return "[]\n";
  return `[\n${items.join(",\n")}\n]\n`;
}

/* ---------------- CSV to SQL ---------------- */

export type Dialect = "postgres" | "mysql" | "sqlite";
export const DIALECT_NAMES: Record<Dialect, string> = { postgres: "PostgreSQL", mysql: "MySQL", sqlite: "SQLite" };

export interface SqlOptions {
  dialect: Dialect;
  table: string;
  /** Add a CREATE TABLE before the inserts. */
  create: boolean;
  /** Treat empty text cells as NULL rather than ''. Empty cells in number columns are always NULL. */
  emptyNull: boolean;
  /** Rows per INSERT statement. */
  batch?: number;
}

type Kind = "int" | "bigint" | "decimal" | "bool" | "date" | "text";
export interface Column {
  name: string;
  kind: Kind;
  type: string;
}

const INT = /^-?(0|[1-9]\d*)$/;
const DEC = /^-?(0|[1-9]\d*)\.(\d+)$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const BOOL = /^(true|false)$/i;
const INT32 = 2147483647;

/** Picks a column type that fits every non-empty value in it. Leading zeros keep a column as text. */
export function columnKind(values: string[]): { kind: Kind; scale: number; precision: number; longest: number } {
  let kind: Kind | null = null;
  let scale = 0;
  let whole = 1;
  let longest = 0;
  for (const v of values) {
    longest = Math.max(longest, v.length);
    if (v === "" || kind === "text") continue; // keep reading for the longest value
    let k: Kind;
    const dec = DEC.exec(v);
    if (INT.test(v)) {
      const digits = v.replace("-", "").length;
      k = digits > 18 ? "text" : Math.abs(Number(v)) > INT32 ? "bigint" : "int";
      whole = Math.max(whole, digits);
    } else if (dec) {
      k = "decimal";
      scale = Math.max(scale, dec[2].length);
      whole = Math.max(whole, dec[1].length);
    } else if (BOOL.test(v)) k = "bool";
    else if (DATE.test(v)) k = "date";
    else k = "text";
    if (kind === null) kind = k;
    else if (kind !== k) {
      const nums: Kind[] = ["int", "bigint", "decimal"];
      if (nums.includes(kind) && nums.includes(k)) kind = nums[Math.max(nums.indexOf(kind), nums.indexOf(k))];
      else kind = "text";
    }
  }
  return { kind: kind ?? "text", scale, precision: Math.min(65, whole + scale), longest };
}

function sqlType(c: ReturnType<typeof columnKind>, d: Dialect): string {
  switch (c.kind) {
    case "int":
      return "INTEGER";
    case "bigint":
      return d === "sqlite" ? "INTEGER" : "BIGINT";
    case "decimal":
      return d === "sqlite" ? "REAL" : d === "mysql" ? `DECIMAL(${c.precision}, ${Math.min(30, c.scale)})` : "NUMERIC";
    case "bool":
      return d === "sqlite" ? "INTEGER" : "BOOLEAN";
    case "date":
      return d === "sqlite" ? "TEXT" : "DATE";
    default:
      return d === "mysql" && c.longest <= 255 ? "VARCHAR(255)" : "TEXT";
  }
}

/** Quotes a table or column name so spaces, capitals and reserved words work. */
export function quoteName(name: string, d: Dialect): string {
  return d === "mysql" ? `\`${name.replace(/`/g, "``")}\`` : `"${name.replace(/"/g, '""')}"`;
}

/** A text value in single quotes. MySQL also reads backslashes as escapes by default, so they're doubled. */
export function quoteText(v: string, d: Dialect): string {
  let s = v.replace(/'/g, "''");
  if (d === "mysql") s = s.replace(/\\/g, "\\\\");
  return `'${s}'`;
}

export function sqlColumns(t: Table, d: Dialect): Column[] {
  return t.headers.map((name, i) => {
    const c = columnKind(t.rows.map((r) => r[i] ?? ""));
    return { name, kind: c.kind, type: sqlType(c, d) };
  });
}

function sqlValue(v: string, col: Column, o: SqlOptions): string {
  if (v === "") return col.kind === "text" && !o.emptyNull ? "''" : "NULL";
  switch (col.kind) {
    case "int":
    case "bigint":
    case "decimal":
      return v;
    case "bool":
      return o.dialect === "sqlite" ? (v.toLowerCase() === "true" ? "1" : "0") : v.toUpperCase();
    default:
      return quoteText(v, o.dialect);
  }
}

export function tableToSql(t: Table, o: SqlOptions): string {
  const cols = sqlColumns(t, o.dialect);
  const name = quoteName(o.table || "my_table", o.dialect);
  const out: string[] = [];
  if (o.create) {
    out.push(`CREATE TABLE ${name} (\n${cols.map((c) => `  ${quoteName(c.name, o.dialect)} ${c.type}`).join(",\n")}\n);`);
  }
  const head = `INSERT INTO ${name} (${cols.map((c) => quoteName(c.name, o.dialect)).join(", ")}) VALUES`;
  const batch = o.batch ?? 500;
  for (let i = 0; i < t.rows.length; i += batch) {
    const rows = t.rows.slice(i, i + batch).map((r) => `  (${cols.map((c, j) => sqlValue(r[j] ?? "", c, o)).join(", ")})`);
    out.push(`${head}\n${rows.join(",\n")};`);
  }
  return out.join("\n\n") + "\n";
}

/** A table name from a file name: lower case, letters, digits and underscores. */
export function tableNameFrom(file: string): string {
  const n = file
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return !n ? "my_table" : /^\d/.test(n) ? `t_${n}` : n;
}
