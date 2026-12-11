import { describe, expect, it } from "vitest";
import { parseJson } from "@/lib/text/json";
import { arrayToTable, findTables, formatPath, getAt, jsonToTs, measure, searchJson } from "./json-tools";

const doc = parseJson(`{
  "store": "Corner",
  "first-name": "Ana",
  "users": [
    { "id": 1, "name": "Ana", "address": { "city": "Lisbon" }, "tags": ["a", "b"] },
    { "id": 12345678901234567890, "name": null, "email": "bo@example.com" }
  ],
  "empty": [],
  "id": 1, "id": 2
}`);

describe("paths", () => {
  it("writes paths you can paste into code", () => {
    expect(formatPath(["users", 0, "name"])).toBe("users[0].name");
    expect(formatPath(["first-name"])).toBe('["first-name"]');
    expect(formatPath([0, "a b"], "data")).toBe('data[0]["a b"]');
    expect(formatPath([])).toBe("");
  });

  it("finds values by path, with the last repeated key winning", () => {
    expect(getAt(doc, ["users", 1, "id"])).toEqual({ t: "num", raw: "12345678901234567890" });
    expect(getAt(doc, ["id"])).toEqual({ t: "num", raw: "2" });
    expect(getAt(doc, ["users", 5])).toBeUndefined();
    expect(getAt(doc, ["store", "x"])).toBeUndefined();
  });

  it("counts values without recursion", () => {
    expect(measure(doc)).toEqual({ values: 19, depth: 4 });
    const deep = parseJson("[".repeat(5000) + "]".repeat(5000));
    expect(measure(deep).depth).toBe(4999);
  });
});

describe("searchJson", () => {
  it("finds keys and values in document order", () => {
    const r = searchJson(doc, "ana");
    expect(r.matches.map((m) => formatPath(m.parts))).toEqual(['["first-name"]', "users[0].name"]);
    expect(searchJson(doc, "CITY").matches[0]).toMatchObject({ on: "key", parts: ["users", 0, "address", "city"], value: '"Lisbon"' });
    expect(searchJson(doc, "a", 2)).toMatchObject({ more: true });
  });
});

describe("tables", () => {
  it("finds arrays of objects", () => {
    expect(findTables(doc)).toEqual([{ parts: ["users"], rows: 2 }]);
    expect(findTables(parseJson('[{"a":1}]'))).toEqual([{ parts: [], rows: 1 }]);
  });

  it("flattens objects into columns from every item", () => {
    expect(arrayToTable(getAt(doc, ["users"])!)).toEqual({
      headers: ["id", "name", "address.city", "tags", "email"],
      rows: [
        ["1", "Ana", "Lisbon", '["a","b"]', ""],
        ["12345678901234567890", "", "", "", "bo@example.com"],
      ],
    });
    expect(arrayToTable(parseJson("[1, \"x\"]"))).toEqual({ headers: ["value"], rows: [["1"], ["x"]] });
    expect(arrayToTable(parseJson("{}"))).toBeNull();
  });
});

describe("jsonToTs", () => {
  it("names nested types, marks missing keys optional and quotes odd keys", () => {
    expect(jsonToTs(doc, { root: "Root", style: "interface", exported: true })).toBe(
      `export interface Root {
  store: string;
  "first-name": string;
  users: User[];
  empty: unknown[];
  id: number;
}

export interface User {
  id: number;
  name: string | null;
  address?: Address;
  tags?: string[];
  email?: string;
}

export interface Address {
  city: string;
}
`,
    );
  });

  it("handles a root array, mixed items and the type style", () => {
    expect(jsonToTs(parseJson('[{"a":1},{"a":"x"},3]'), { root: "data", style: "type", exported: false })).toBe(
      `type Data = (DataItem | number)[];

type DataItem = {
  a: string | number;
};
`,
    );
    expect(jsonToTs(parseJson('"hi"'), { root: "Root", style: "interface", exported: false })).toBe("type Root = string;\n");
    expect(jsonToTs(parseJson('{"user":{"a":1},"users":[{"b":2}]}'), { root: "Root", style: "interface", exported: false })).toContain("users: User2[];");
  });
});

describe("large JSON", () => {
  it("finds tables quickly in an object with many keys", () => {
    const big = parseJson(`{${Array.from({ length: 50_000 }, (_, i) => `"k${i}": ${i}`).join(",")}, "rows": [{"a": 1}]}`);
    const start = performance.now();
    findTables(big);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(arrayToTable(parseJson(`[${Array.from({ length: 200_000 }, (_, i) => `{"n": ${i}}`).join(",")}]`))!.rows).toHaveLength(200_000);
  });
});
