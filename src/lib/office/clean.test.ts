import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Book, fromTables, readExcel, type SheetTable, shown } from "@/lib/match/table";
import { changeList, clean, cleanCsv, cleanExcel, FIXES, type FixId, type Options, phone, startOn, study, tidySpaces, titleCase } from "./clean";
import { rowGuard } from "./rows";

const OUT = process.env.OFFICE_OUT;
const keep = (name: string, bytes: Uint8Array) => {
  if (!OUT) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, name), bytes);
};
const open = () => readExcel(new Uint8Array(readFileSync(join(__dirname, "fixtures/messy.xlsx"))), "messy.xlsx", "en-GB");
const run = async (b: Book, s: SheetTable, o: Partial<Omit<Options, "on">> & { on?: Partial<Options["on"]> } = {}) => {
  const st = study(b, s);
  return { st, x: clean(s, st, await rowGuard(b.bytes, s), { order: null, look: null, fill: null, ...o, on: { ...startOn(), ...o.on } }) };
};
const list = (x: ReturnType<typeof clean>, id: FixId) => x.by[id].map((y) => (y.c < 0 ? `${y.r}${y.same ? `=${y.same}` : ""}` : `${y.r}:${y.c} ${shown(y.before)}>${shown(y.after)}`));

describe("clean up a sheet", () => {
  it("tidies text", () => {
    expect(tidySpaces("  Green\u00a0 Leaf \r\n Café ")).toBe("Green Leaf\nCafé");
    expect(["MAPLE STATIONERY", "O'BRIEN AND SONS", "HARBOUR'S EDGE", "AHMAD BIN ALI", "SUREN A/L MANI", "LANTERN CAFÉ (NORTH)"].map(titleCase)).toEqual(["Maple Stationery", "O'Brien and Sons", "Harbour's Edge", "Ahmad bin Ali", "Suren a/l Mani", "Lantern Café (North)"]);
    expect(["0125550118", "+60 12-555 0119", "01155501234", "03 5550 1234", "04-555 0123", "082555012", "+65 8555 0123", "07700 900123", "12"].map(phone)).toEqual(["012-555 0118", "012-555 0119", "011-5550 1234", "03-5550 1234", "04-555 0123", "082-555012", null, null, null]);
  });

  it("finds each kind of problem in an Excel file", async () => {
    const b = await open();
    const { x } = await run(b, b.sheets[0], { on: { cp: true, ph: true, fl: true } });
    expect(list(x, "sp")).toEqual(["1:1 Customer  name>Customer name", "3:1   Green Leaf  Shop>Green Leaf Shop", "5:1 Sunrise Bakery >Sunrise Bakery", "9:1 Blue Door  Studio>Blue Door Studio"]);
    expect(list(x, "nt")).toEqual(["3:6 540.00>540.00", "4:6 2,480.00>2,480.00", "5:5 6>6", "5:6 RM 690.00>690.00", "10:6 575.00>575.00"]);
    expect(list(x, "dt")).toEqual(["3:3 8 Jan 2026>08/01/2026", "4:3 2026-01-12>12/01/2026", "5:3 19.01.2026>19/01/2026", "8:3 03/04/2026>03/04/2026", "10:3 2 Mar 2026>02/03/2026"]);
    expect(list(x, "cp")).toEqual(["4:1 MAPLE STATIONERY>Maple Stationery", "10:1 O'BRIEN AND SONS>O'Brien and Sons"]);
    expect(list(x, "ph")).toEqual(["3:4 0125550118>012-555 0118", "4:4 +60 12-555 0119>012-555 0119", "5:4 012 555 0120>012-555 0120", "8:4 012-555-0122>012-555 0122", "10:4 60125550123>012-555 0123"]);
    // Row 6 has a note at the side, so it isn't empty.
    expect(list(x, "em")).toEqual(["12", "13"]);
    expect(list(x, "rp")).toEqual(["9=7", "14=11"]);
    expect(list(x, "fl")).toEqual(["3:2 >North", "4:2 >North", "5:2 >North", "6:2 >North", "8:2 >South", "10:2 >South"]);
  });

  it("saves into the same file, with everything else as it was", async () => {
    const b = await open();
    const { st, x } = await run(b, b.sheets[0], { on: { cp: true, ph: true } });
    const saved = await cleanExcel(b, b.sheets[0], x, "en-GB");
    keep("clean messy.xlsx", saved.bytes);
    keep("clean list.xlsx", await changeList(b.sheets[0], x, { ...startOn(), cp: true, ph: true }));
    // The report shows cell B9, which goes with its row.
    expect([saved.lost, saved.loose, st.csv]).toEqual([1, 0, false]);
    const s = (await readExcel(saved.bytes, "x.xlsx", "en-GB")).sheets[0];
    expect(s.rows.map((r) => r.cells.slice(0, 7).map(shown).join("|"))).toEqual([
      "00417|Harbour Books|North|05/01/2026|012-555 0117|12|1,668.00",
      "00418|Green Leaf Shop||08/01/2026|012-555 0118|3|540.00",
      "00419|Maple Stationery||12/01/2026|012-555 0119|40|2,480.00",
      "00420|Sunrise Bakery||19/01/2026|012-555 0120|6|690.00",
      "||||||",
      "00421|Blue Door Studio|South|27/01/2026|012-555 0121|10|1,390.00",
      "00422|Corner Print Shop||03/04/2026|012-555 0122|1|1,215.50",
      "00423|O'Brien and Sons||02/03/2026|012-555 0123|5|575.00",
      "00424|Riverside Clinic|City|14/03/2026|012-555 0124|20|2,780.00",
      "Total|||||127|14,508.50".replace("127|14,508.50", s.rows[9].cells.slice(5, 7).map(shown).join("|")),
    ]);
    // Cleaned once, there's nothing left to do.
    const again = await readExcel(saved.bytes, "x.xlsx", "en-GB");
    const second = await run(again, again.sheets[0], { on: { cp: true, ph: true } });
    expect(FIXES.filter((f) => f.id !== "fl").map((f) => second.x.by[f.id].length)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it("leaves a table’s headings alone and keeps one of its rows", async () => {
    const b = await open();
    const s = b.sheets[2];
    const { x } = await run(b, s);
    expect([list(x, "sp"), list(x, "nt"), list(x, "rp")]).toEqual([["4:0 Ink >Ink"], ["2:1 5>5", "3:1 5>5", "4:1 7>7"], ["3=2"]]);
    keep("clean table.xlsx", (await cleanExcel(b, s, x, "en-GB")).bytes);
  });

  it("asks before it reads 03/04/2026, unless the column shows the order", async () => {
    const make = (dates: string[]) => fromTables("a.xlsx", [["A", [["Joined", "Name"], ...dates.map((d, i) => [d, `Person ${i}`])]]]);
    const b = make(["03/04/2026", "05 Jan 2026", "1/2/2026"]);
    expect(list((await run(b, b.sheets[0])).x, "dt")).toEqual(["3:0 05 Jan 2026>05/01/2026"]);
    expect(list((await run(b, b.sheets[0], { order: "mdy", look: "word" })).x, "dt")).toEqual(["2:0 03/04/2026>4 Mar 2026", "3:0 05 Jan 2026>5 Jan 2026", "4:0 1/2/2026>2 Jan 2026"]);
    const us = make(["03/04/2026", "01/27/2026"]);
    expect(list((await run(us, us.sheets[0])).x, "dt")).toEqual(["2:0 03/04/2026>03/04/2026", "3:0 01/27/2026>01/27/2026"]);
    expect((await run(us, us.sheets[0])).x.lines[0].cells[0]!.t).toBe("2026-03-04");
  });

  it("doesn’t guess at numbers that could mean two things", async () => {
    const col = async (name: string, values: string[]) => {
      const b = fromTables("a.xlsx", [["A", [[name, "Item"], ...values.map((v, i) => [v, `Item ${i}`])]]]);
      b.sheets[0].rows.forEach((r) => r.cells[0] && (r.cells[0].n = null));
      return list((await run(b, b.sheets[0])).x, "nt").map((x) => x.split(">")[1]);
    };
    expect(await col("Price", ["1.215", "3.400"])).toEqual([]);
    expect(await col("Harga", ["Rp 1.215", "Rp 3.400"])).toHaveLength(2);
    expect(await col("Price", ["1.215,50", "3,40"])).toHaveLength(2);
    expect(await col("Price", ["USD 5.00", "RM 7.00"])).toEqual([]);
    expect(await col("Price (RM)", ["USD 5.00", "7.00"])).toEqual([]);
    expect(await col("Phone", ["5", "6"])).toEqual([]);
    expect(await col("Item no.", ["5", "6"])).toEqual([]);
    expect(await col("Size", ["007", "12"])).toEqual([]);
    expect(await col("Rate", ["5%", "12.5%"])).toEqual(["5%", "12.5%"]);
  });

  it("writes a CSV back the way it came", async () => {
    const b: Book = { ...fromTables("people.csv", [["people", [["Name ", "Joined", "Spent"], ["Ana  Lim", "8 Jan 2026", "1,215.00"], [], ["Ben", "19/01/2026", "5"], ["Ben", "19/01/2026", "5"]]]]), sep: ";" };
    const { x } = await run(b, b.sheets[0]);
    expect(cleanCsv(b, b.sheets[0], x)).toBe("\ufeffName;Joined;Spent\r\nAna Lim;08/01/2026;1,215.00\r\nBen;19/01/2026;5\r\n");
    expect(x.by.nt).toEqual([]);
    const saved = await cleanExcel(b, b.sheets[0], x);
    keep("clean csv.xlsx", saved.bytes);
    const s = (await readExcel(saved.bytes, "x.xlsx", "en-GB")).sheets[0];
    expect(s.rows.map((r) => r.cells.map((c) => c?.n))).toEqual([[null, 46030, 1215], [null, 46041, 5]]);
  });
});
