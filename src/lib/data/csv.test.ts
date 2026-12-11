import { describe, expect, it } from "vitest";
import { columnKind, jsonCell, quoteName, quoteText, sqlColumns, tableNameFrom, tableToJson, tableToSql } from "./convert";
import { cleanHeaders, decodeText, detectDelimiter, isSafeNumber, parseCsv, parseRows, writeCsv } from "./csv";

describe("parseRows", () => {
  it("reads quoted cells with separators, line breaks and doubled quotes", () => {
    expect(parseRows('a,b\n"x, y","line 1\nline 2"\n"say ""hi""",z', ",")).toEqual([
      ["a", "b"],
      ["x, y", "line 1\nline 2"],
      ['say "hi"', "z"],
    ]);
  });

  it("handles CRLF, CR, a BOM and a line break at the end", () => {
    expect(parseRows("\ufeffa,b\r\n1,2\r\n", ",")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseRows("a\r1\r", ",")).toEqual([["a"], ["1"]]);
  });

  it("keeps an empty last cell", () => {
    expect(parseRows("a,b,\n1,2,", ",")).toEqual([
      ["a", "b", ""],
      ["1", "2", ""],
    ]);
  });

  it("keeps CRLF inside quotes and skips blank lines", () => {
    expect(parseRows('a\n\n"1\r\n2"\n\n', ",")).toEqual([["a"], ["1\r\n2"]]);
  });
});

describe("detectDelimiter", () => {
  it("finds comma, semicolon, tab and pipe", () => {
    expect(detectDelimiter("a,b,c\n1,2,3")).toBe(",");
    expect(detectDelimiter("name;price\nTea;1,50\nCake;3,20")).toBe(";");
    expect(detectDelimiter("Name\tAge\nAna\t31\nBo\t40")).toBe("\t");
    expect(detectDelimiter("a|b\n1|2")).toBe("|");
  });

  it("ignores separators inside quotes", () => {
    expect(detectDelimiter('a;b\n"1,2,3";x\n"4,5";y')).toBe(";");
  });

  it("falls back to a comma for one column", () => {
    expect(detectDelimiter("name\nAna\nBo")).toBe(",");
  });
});

describe("parseCsv", () => {
  it("names empty and repeated headers", () => {
    expect(cleanHeaders(["id", "", "id", "id"])).toEqual({ headers: ["id", "column_2", "id_2", "id_3"], renamed: 3 });
  });

  it("pads short rows and counts them", () => {
    const t = parseCsv("a,b,c\n1,2\n4,5,6,7");
    expect(t.headers).toEqual(["a", "b", "c", "column_4"]);
    expect(t.rows).toEqual([
      ["1", "2", "", ""],
      ["4", "5", "6", "7"],
    ]);
    expect(t.uneven).toBe(1);
  });

  it("can read a file without a header row", () => {
    const t = parseCsv("1,2\n3,4", { header: false });
    expect(t.headers).toEqual(["column_1", "column_2"]);
    expect(t.rows).toHaveLength(2);
  });
});

describe("writeCsv", () => {
  it("quotes only cells that need it and round-trips", () => {
    const t = { headers: ["a", "b"], rows: [["x, y", 'say "hi"'], ["line\nbreak", "plain"]] };
    const csv = writeCsv(t);
    expect(csv).toBe('a,b\r\n"x, y","say ""hi"""\r\n"line\nbreak",plain\r\n');
    const back = parseCsv(csv);
    expect(back.rows).toEqual(t.rows);
  });

  it("adds a BOM for Excel and uses the chosen separator", () => {
    expect(writeCsv({ headers: ["a", "b"], rows: [["1,5", "2"]] }, { delimiter: ";", bom: true })).toBe("\ufeffa;b\r\n1,5;2\r\n");
  });
});

describe("decodeText", () => {
  it("reads UTF-8, and Windows-1252 when the bytes aren't UTF-8", () => {
    expect(decodeText(new TextEncoder().encode("café"))).toEqual({ text: "café", encoding: "UTF-8" });
    expect(decodeText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toEqual({ text: "café", encoding: "Windows-1252" });
  });
});

describe("CSV to JSON", () => {
  it("keeps numbers as typed and leaves risky ones as text", () => {
    expect(isSafeNumber("1.50")).toBe(true);
    expect(isSafeNumber("007")).toBe(false);
    expect(isSafeNumber("+1")).toBe(false);
    expect(isSafeNumber("9007199254740993")).toBe(false);
    expect(isSafeNumber("1e3")).toBe(true);
    expect(jsonCell("1.50", true)).toBe("1.50");
    expect(jsonCell("007", true)).toBe('"007"');
    expect(jsonCell("TRUE", true)).toBe("true");
    expect(jsonCell("", true)).toBe("null");
    expect(jsonCell("", false)).toBe('""');
    expect(jsonCell("42", false)).toBe('"42"');
  });

  it("writes objects and arrays", () => {
    const t = { headers: ["name", "age"], rows: [["Ana", "31"], ['Bo "B"', ""]] };
    const pretty = tableToJson(t, { shape: "objects", types: true, indent: 2 });
    expect(JSON.parse(pretty)).toEqual([
      { name: "Ana", age: 31 },
      { name: 'Bo "B"', age: null },
    ]);
    expect(tableToJson(t, { shape: "objects", types: true, indent: 0 })).toBe('[\n{"name":"Ana","age":31},\n{"name":"Bo \\"B\\"","age":null}\n]\n');
    expect(JSON.parse(tableToJson(t, { shape: "arrays", types: false, indent: 2 }))).toEqual([
      ["name", "age"],
      ["Ana", "31"],
      ['Bo "B"', ""],
    ]);
    expect(tableToJson({ headers: ["a"], rows: [] }, { shape: "objects", types: true, indent: 2 })).toBe("[]\n");
  });
});

describe("CSV to SQL", () => {
  it("picks column types", () => {
    expect(columnKind(["1", "2", ""]).kind).toBe("int");
    expect(columnKind(["1", "3000000000"]).kind).toBe("bigint");
    expect(columnKind(["1", "2.50"])).toMatchObject({ kind: "decimal", scale: 2, precision: 3 });
    expect(columnKind(["007", "12"]).kind).toBe("text");
    expect(columnKind(["true", "FALSE"]).kind).toBe("bool");
    expect(columnKind(["2026-12-11", ""]).kind).toBe("date");
    expect(columnKind(["12345678901234567890"]).kind).toBe("text");
    expect(columnKind(["a", "x".repeat(300)]).longest).toBe(300);
  });

  it("quotes names and text for each database", () => {
    expect(quoteName("order", "mysql")).toBe("`order`");
    expect(quoteName('my "t"', "postgres")).toBe('"my ""t"""');
    expect(quoteText("it's C:\\temp", "postgres")).toBe("'it''s C:\\temp'");
    expect(quoteText("it's C:\\temp", "mysql")).toBe("'it''s C:\\\\temp'");
  });

  it("writes CREATE TABLE and batched INSERTs", () => {
    const t = { headers: ["id", "name", "paid", "zip"], rows: [["1", "Ana", "true", "01234"], ["2", "", "false", ""], ["3", "O'Neil", "", "90210"]] };
    expect(sqlColumns(t, "sqlite").map((c) => c.type)).toEqual(["INTEGER", "TEXT", "INTEGER", "TEXT"]);
    const sql = tableToSql(t, { dialect: "postgres", table: "people", create: true, emptyNull: false, batch: 2 });
    expect(sql).toBe(
      'CREATE TABLE "people" (\n  "id" INTEGER,\n  "name" TEXT,\n  "paid" BOOLEAN,\n  "zip" TEXT\n);\n\n' +
        'INSERT INTO "people" ("id", "name", "paid", "zip") VALUES\n  (1, \'Ana\', TRUE, \'01234\'),\n  (2, \'\', FALSE, \'\');\n\n' +
        "INSERT INTO \"people\" (\"id\", \"name\", \"paid\", \"zip\") VALUES\n  (3, 'O''Neil', NULL, '90210');\n",
    );
    expect(tableToSql(t, { dialect: "sqlite", table: "p", create: false, emptyNull: true })).toContain("(2, NULL, 0, NULL)");
    expect(sqlColumns(t, "mysql").map((c) => c.type)).toEqual(["INTEGER", "VARCHAR(255)", "BOOLEAN", "VARCHAR(255)"]);
  });

  it("makes a table name from a file name", () => {
    expect(tableNameFrom("Sales Report 2026.csv")).toBe("sales_report_2026");
    expect(tableNameFrom("2026.csv")).toBe("t_2026");
    expect(tableNameFrom("!!.csv")).toBe("my_table");
  });
});

describe("large files", () => {
  it("reads a million rows without overflowing the stack", () => {
    const t = parseCsv("a,b\n" + "1,2\n".repeat(1_000_000));
    expect(t.headers).toEqual(["a", "b"]);
    expect(t.rows).toHaveLength(1_000_000);
    expect(t.rows[999_999]).toEqual(["1", "2"]);
  });

  it("reads UTF-16 text from Excel's Unicode Text export", () => {
    const le = new Uint8Array([0xff, 0xfe, ...Array.from("Name\tCafé").flatMap((c) => [c.charCodeAt(0), 0])]);
    expect(decodeText(le)).toEqual({ text: "\ufeffName\tCafé".slice(1), encoding: "UTF-16" });
    const be = new Uint8Array([0xfe, 0xff, ...Array.from("Hi").flatMap((c) => [0, c.charCodeAt(0)])]);
    expect(decodeText(be)).toEqual({ text: "Hi", encoding: "UTF-16" });
  });
});
