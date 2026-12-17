import { describe, expect, it } from "vitest";
import { COLUMN_GROUPS, type Column, formatRows, makeRows, PRESETS, sqlName } from "./mock";
import { buildTable, splitCaption, type TableOptions, toLatex, toMarkdown, toWordHtml, toHtml } from "./table";

describe("mock data", () => {
  const people = PRESETS.people.columns;

  it("makes the same rows from the same seed, and new ones from another", () => {
    expect(makeRows(people, 20, "en", "a")).toEqual(makeRows(people, 20, "en", "a"));
    expect(makeRows(people, 20, "en", "a")).not.toEqual(makeRows(people, 20, "en", "b"));
  });

  it("keeps each row consistent: the email fits the name, the country fits the city", () => {
    const cols: Column[] = [
      { name: "first", type: "first", o: {} },
      { name: "last", type: "last", o: {} },
      { name: "email", type: "email", o: {} },
      { name: "city", type: "city", o: {} },
      { name: "country", type: "country", o: {} },
      { name: "phone", type: "phone", o: {} },
    ];
    for (const locale of ["en", "my"] as const)
      for (const [first, last, email, city, country, phone] of makeRows(cols, 200, locale, "x") as string[][]) {
        const plain = (s: string) => s.toLowerCase().replace(/^(bin|binti|a\/l|a\/p) /, "").replace(/[^a-z]/g, "");
        expect(email.startsWith(`${plain(first)}.${plain(last)}`)).toBe(true);
        expect(email).toMatch(/@example\.(com|org|net)$/);
        expect(phone).toMatch(/^\+1 555-01\d\d$/);
        if (locale === "my") expect(country).toBe("Malaysia");
        expect(city).toBeTruthy();
      }
  });

  it("writes Malaysian Chinese names family name first in a full name", () => {
    const rows = makeRows([{ name: "full", type: "full", o: {} }, { name: "last", type: "last", o: {} }, { name: "first", type: "first", o: {} }], 300, "my", "names") as string[][];
    const tan = rows.find(([, last]) => last === "Tan")!;
    expect(tan[0]).toBe(`Tan ${tan[2]}`);
    const malay = rows.find(([, last]) => last.startsWith("bin "))!;
    expect(malay[0]).toBe(`${malay[2]} ${malay[1]}`);
  });

  it("keeps numbers, prices and dates in their ranges, and leaves blanks", () => {
    const cols: Column[] = [
      { name: "n", type: "number", o: { min: 1, max: 5, decimals: 0 } },
      { name: "p", type: "price", o: { min: 5, max: 20 } },
      { name: "d", type: "date", o: { from: "2026-01-01", to: "2026-01-31" } },
      { name: "b", type: "words", o: { blank: 50 } },
      { name: "id", type: "id", o: { start: 1001 } },
    ];
    const rows = makeRows(cols, 400, "en", "r");
    for (const [n, p, d] of rows) {
      expect(n as number).toBeGreaterThanOrEqual(1);
      expect(n as number).toBeLessThanOrEqual(5);
      expect(Number.isInteger(n)).toBe(true);
      expect(p as number).toBeGreaterThanOrEqual(5);
      expect(p as number).toBeLessThan(20);
      expect(d).toMatch(/^2026-01-([0-2]\d|3[01])$/);
    }
    const blanks = rows.filter((r) => r[3] === null).length;
    expect(blanks).toBeGreaterThan(150);
    expect(blanks).toBeLessThan(250);
    expect(rows[0][4]).toBe(1001);
    expect(rows[399][4]).toBe(1400);
  });

  it("makes every kind of column without failing", () => {
    const cols = COLUMN_GROUPS.flatMap((g) => g.items.map(([type]): Column => ({ name: type, type, o: {} })));
    const [row] = makeRows(cols, 1, "en", "all");
    row.forEach((v, i) => expect(v, cols[i].type).not.toBeUndefined());
    expect(row[cols.findIndex((c) => c.type === "uuid")]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("writes CSV, JSON and SQL", () => {
    const cols: Column[] = [
      { name: "name", type: "pick", o: { list: `O'Neil` } },
      { name: "note", type: "pick", o: { list: `a "b"` } },
      { name: "gone", type: "pick", o: { blank: 90, list: "" } },
    ];
    const rows = makeRows(cols, 2, "en", "f");
    expect(formatRows(cols, rows, "csv")).toBe(`name,note,gone\r\nO'Neil,"a ""b""",\r\nO'Neil,"a ""b""",\r\n`);
    expect(JSON.parse(formatRows(cols, rows, "json"))[0]).toEqual({ name: "O'Neil", note: 'a "b"', gone: null });
    expect(formatRows(cols, rows, "sql", "my table")).toBe(`INSERT INTO my_table (name, note, gone) VALUES\n  ('O''Neil', 'a "b"', NULL),\n  ('O''Neil', 'a "b"', NULL);\n`);
    expect(formatRows(cols, makeRows(cols, 1001, "en", "f"), "sql").match(/INSERT INTO/g)).toHaveLength(3);
    expect(sqlName("2026 sales")).toBe("_2026_sales");
  });
});

describe("CSV to table", () => {
  const CSV = "Measure,Control (n = 42),Treatment (n = 45),Difference,p\nAge (years),34.218,33.874,-0.344,0.812\nSleep (hours),6.412,7.105,0.693,0.004\nStress score,21.733,17.29,-4.443,0.0003\nSteps per day,6812.4,8120.95,1308.55,0.021";
  const o: TableOptions = { header: true, decimals: 2, apa: true, thousands: true, look: "three", caption: "Table 1. Outcomes after eight weeks", note: "Values are means." };

  it("rounds numbers, writes p values the APA way and finds number columns", () => {
    const m = buildTable(CSV, o);
    expect(m.numeric).toEqual([false, true, true, true, true]);
    expect(m.italic).toEqual([false, false, false, false, true]);
    expect(m.rows[0]).toEqual(["Age (years)", "34.22", "33.87", "−0.34", ".812"]);
    expect(m.rows[2][4]).toBe("< .001");
    expect(m.rows[3]).toEqual(["Steps per day", "6,812.40", "8,120.95", "1,308.55", ".021"]);
    expect(buildTable(CSV, { ...o, decimals: "keep", apa: false, thousands: false }).rows[3]).toEqual(["Steps per day", "6812.4", "8120.95", "1308.55", "0.021"]);
    expect(buildTable("a,b\nx,-0.001", { ...o, decimals: 2 }).rows[0][1]).toBe("0.00");
  });

  it("reads cells pasted from Excel (tabs) and semicolon CSVs", () => {
    expect(buildTable("Name\tScore\nAna\t1234.5\n", o)).toMatchObject({ delimiter: "\t", rows: [["Ana", "1,234.50"]] });
    expect(buildTable("Name;Score\nAna;12\n", o)).toMatchObject({ delimiter: ";", rows: [["Ana", "12.00"]] });
  });

  it("splits the caption into its label and title", () => {
    expect(splitCaption("Table 1. Outcomes")).toEqual(["Table 1", "Outcomes"]);
    expect(splitCaption("Table S2 Sleep by group")).toEqual(["Table S2", "Sleep by group"]);
    expect(splitCaption("Outcomes")).toEqual(["", "Outcomes"]);
  });

  it("writes LaTeX with booktabs, escaping special characters", () => {
    const tex = toLatex(buildTable("Item,Share %\nR&D_1,50%\n", { ...o, caption: "Table 2. Costs & more" }), { ...o, caption: "Table 2. Costs & more" });
    expect(tex).toContain("\\usepackage{booktabs}");
    expect(tex).toContain("\\caption{Costs \\& more}");
    expect(tex).toContain("\\label{tab:costs-more}");
    expect(tex).toContain("\\begin{tabular}{lr}");
    expect(tex).toContain("R\\&D\\_1 & 50.00\\% \\\\");
    expect(tex).toMatch(/\\toprule[\s\S]*\\midrule[\s\S]*\\bottomrule/);
    const full = toLatex(buildTable(CSV, o), o);
    expect(full).toContain("$-$0.34");
    expect(full).toContain("$<$ .001");
    expect(full).toContain("\\textit{p} \\\\");
    expect(full).toContain("\\textit{Note.} Values are means.");
  });

  it("writes Markdown with numbers lined up on the right", () => {
    const md = toMarkdown(buildTable(CSV, o), o);
    expect(md.split("\n")[0]).toBe("**Table 1. Outcomes after eight weeks**");
    expect(md).toContain("| Steps per day | ");
    expect(md).toMatch(/\| -+:\s\|\s*$/m);
    expect(md).toContain("*Note.* Values are means.");
  });

  it("writes HTML and a Word table with three lines", () => {
    const m = buildTable(CSV, o);
    const html = toHtml(m, o);
    expect(html).toContain("<caption><strong>Table 1</strong><br><em>Outcomes after eight weeks</em></caption>");
    expect(html).toContain('<td style="text-align:right">&lt; .001</td>');
    const word = toWordHtml(m, o);
    expect(word.match(/border-top:1\.5pt/g)).toHaveLength(5);
    expect(word.match(/border-bottom:1\.5pt/g)).toHaveLength(5);
    expect(word).toContain("<i>p</i>");
    expect(toWordHtml(m, { ...o, look: "grid" })).toContain("border:0.75pt solid windowtext");
  });
});
