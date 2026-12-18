import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { assign, canUseFormulas, changes, copyColumns, guessData, guessPairs, makeLink, makeMap, type Memory, plan, remember, rowsAt, rowsText, type SaveOptions, settle, total } from "./model";
import { find, indexOf } from "./rules";
import { fromTables, patchSheet, readExcel, saveBook, type SheetTable, shown, stylesPatcher, textRows, withHeadRow } from "./table";

const PLACES = ["Sabah (Member)", "Sabah (Non-Member)", "Sarawak (Member)", "Sarawak (Non-Member)", "Peninsular (Member)", "Peninsular (Non-Member)", "WP Kuala Lumpur", "WP Labuan", "WP Putrajaya", "International"];

describe("deciding what a typed answer means", () => {
  const check = (options: string[], cases: [typed: string, how: string, to?: string | null, sure?: boolean][]) => {
    const ix = indexOf(options);
    for (const [typed, how, to, sure] of cases) {
      const f = find(typed, ix);
      expect([typed, f.how]).toEqual([typed, how]);
      if (to) expect([typed, f.to ?? f.picks[0]]).toEqual([typed, to]);
      if (sure != null) expect([typed, f.sure]).toEqual([typed, sure]);
    }
  };

  it("settles small differences and asks about the rest", () => {
    check(PLACES, [
      ["Sabah (Member)", "same"],
      ["Sabah Member", "tidy", "Sabah (Member)"],
      ["SABAH MEMBER ", "tidy", "Sabah (Member)"],
      ["Sabah(Member)", "tidy", "Sabah (Member)"],
      ["Sabah Non Member", "tidy", "Sabah (Non-Member)"],
      ["Sabah NonMember", "tidy", "Sabah (Non-Member)"],
      ["Sabah bukan Member", "tidy", "Sabah (Non-Member)"],
      ["Member Sabah", "check", "Sabah (Member)", true],
      ["Sabah Guest", "check", "Sabah (Member)", false],
      ["Sbah Member", "check", "Sabah (Member)", true],
      ["Sbah Non Member", "check", "Sabah (Non-Member)", true],
      ["Sabah", "check", null, false],
      ["Swk Member", "check", "Sarawak (Member)", true],
      ["W.P. Kuala Lumpur", "tidy", "WP Kuala Lumpur"],
      ["KL", "check", "WP Kuala Lumpur", true],
      ["Kuala Lumpur", "check", "WP Kuala Lumpur", true],
      ["Putra Jaya", "check", "WP Putrajaya", true],
      ["Intl", "check", "International", true],
      ["Singapore", "none"],
      ["???", "none"],
    ]);
    check(
      ["Human Resources", "Information Technology", "Finance", "Marketing", "Customer Support", "Research & Development"],
      [
        ["HR", "check", "Human Resources", true],
        ["I.T.", "check", "Information Technology", true],
        ["R&D", "check", "Research & Development", true],
        ["Research and Development", "tidy"],
        ["Finance Dept", "check", "Finance", false],
        ["Marketting", "check", "Marketing", true],
        ["Sales", "none"],
      ],
    );
  });

  it("reads first letters inside a longer name", () => {
    check(["Kuala Lumpur HQ", "Johor (Store)", "Penang Office"], [["KL", "check", "Kuala Lumpur HQ", true], ["K.L. HQ", "check", "Kuala Lumpur HQ", true], ["KL office", "check", null, false]]);
  });

  it("only says a word isn't in the list when that's true", () => {
    const ix = indexOf(["Online Shop", "Penang (Store)", "Penang (Warehouse)"]);
    expect(find("Penang Shop", ix)).toMatchObject({ picks: ["Penang (Store)", "Penang (Warehouse)", "Online Shop"], why: "No name has all of these words", sure: false });
    expect(find("Penang Kiosk", ix)).toMatchObject({ why: "“Kiosk” isn’t in your list", sure: false });
  });

  it("never matches a name with its opposite", () => {
    check(["Sabah (Member)", "Sarawak (Member)"], [["Sabah Non Member", "none"], ["Sbah non-member", "none"]]);
    check(["Active", "Male", "Paid", "A-", "C++", "1.5", "12", "Grade 1"], [["Inactive", "none"], ["Female", "none"], ["Unpaid", "none"], ["C#", "none"], ["15", "none"], ["Grade 2", "check", null, false], ["grade 1", "tidy", "Grade 1"]]);
  });

  it("finds the same name in a long list", () => {
    const list = [...PLACES, ...Array.from({ length: 900 }, (_, i) => `Branch ${String.fromCharCode(65 + (i % 26))}${"aeiou"[i % 5]}${"lmnrst"[i % 6]}a ${"north south east west".split(" ")[i % 4]} ${i}`)];
    check(list, [["Sbah Member", "check", "Sabah (Member)", true], ["KL", "check", "WP Kuala Lumpur", true], ["Putra Jaya", "check", "WP Putrajaya"], ["Sabah Member", "tidy", "Sabah (Member)"]]);
  });
});

const staff = () =>
  fromTables("staff.xlsx", [
    ["Staff", [["Staff no", "Place", "Score"], ["S1", "Sabah Member", 1], ["S2", "Sbah Member", 2], ["S3", "Sabah", 3], ["S4", "Sabah", 3], ["S5", "Sarawak (Member)", 2], ["S6", "Mars", 1], ["S7", "", 1]]],
    ["Places", [["Place", "Code", "Rate"], ["Sabah (Member)", "007", 12.5], ["Sabah (Non-Member)", "008", 10], ["Sarawak (Member)", "009", 11], ["Sarawak (Member)", "999", 0]]],
  ]);
const SAVE: SaveOptions = { put: "new", as: "values", miss: "empty" };
const none: Memory = new Map();

describe("mapping and matching", () => {
  it("finds the data and the columns that belong together, but not two columns of small numbers", () => {
    const b = staff();
    const data = guessData([b.sheets[1], b.sheets[0]]);
    expect(data.name).toBe("Staff");
    expect(guessPairs(data, [b.sheets[1]]).map((p) => [p.dc, p.oc])).toEqual([[1, 0]]);
    const nums = fromTables("x", [["A", [["Score", "Id"], [1, "a"], [2, "b"], [3, "c"], [4, "d"], [5, "e"]]], ["B", [["Rate", "N"], [1, "x"], [2, "y"], [9, "z"]]]]);
    expect(guessPairs(nums.sheets[0], [nums.sheets[1]])).toEqual([]);
  });

  it("takes the short file as the data when the other is a longer list of everyone", () => {
    const staff = fromTables("staff.csv", [["staff", [["Staff no", "Name"], [101, "Aina"], [102, "Mei"], [109, "Raj"]]]]);
    const bank = fromTables("bank.csv", [["bank", [["Staff no", "Bank"], [102, "B"], [101, "A"], [109, "C"], [110, "D"]]]]);
    expect(guessData([...staff.sheets, ...bank.sheets]).name).toBe("staff");
    const list = fromTables("list.csv", [["list", [["Place", "Code"], ["Sabah (Member)", "1"], ["Sarawak (Member)", "2"]]]]);
    const typed = fromTables("typed.csv", [["typed", [["No", "Place"], ...Array.from({ length: 40 }, (_, i) => [`A${i}`, ["Sabah Member", "Sarawak Member", "Sabah", "Swk"][i % 4]])]]]);
    expect(guessData([...list.sheets, ...typed.sheets]).name).toBe("typed");
  });

  it("counts every row once: named, to check, left as typed or empty", () => {
    const [data, o] = staff().sheets;
    let job = makeMap(data, { dc: 1, o, oc: 0 });
    let s = settle(data, job, none);
    expect([s.nDone, s.nLook, s.nLeft, s.empty]).toEqual([2, 4, 0, 1]);
    expect(job.twice).toEqual(["Sarawak (Member)"]);
    expect(s.look.get("Sabah")).toEqual([4, 5]);

    // One row of "Sabah" is different, then the rest of them.
    job = assign(job, "Sabah", [4], "Sabah (Non-Member)").job;
    s = settle(data, job, none);
    expect(rowsAt(s, "Sabah", "?")).toEqual([5]);
    const all = assign(job, "Sabah", [5], "Sabah (Member)");
    expect(all.everywhere).toBe(true);
    s = settle(data, all.job, none);
    expect(s.byRow.get(4)).toBe("Sabah (Non-Member)");
    expect(s.byRow.get(5)).toBe("Sabah (Member)");
    job = assign(all.job, "Mars", [7], null).job;
    s = settle(data, job, none);
    expect([s.nDone, s.nLook, s.nLeft, s.empty]).toEqual([4, 1, 1, 1]);
    expect([...s.names.values()].reduce((a, n) => a + total(n), 0) + s.nLook + s.nLeft + s.empty).toBe(data.rows.length);
  });

  it("uses earlier choices, and asks again when an answer could be more than one", () => {
    const [data, o] = staff().sheets;
    const m = remember(remember(none, "SBAH member", "Sabah (Member)"), "Sabah", "Sabah (Non-Member)");
    const s = settle(data, makeMap(data, { dc: 1, o, oc: 0 }), m);
    expect(s.byRow.get(3)).toBe("Sabah (Member)");
    expect(s.look.has("Sabah")).toBe(true);
    expect(s.views.get("Sabah")!.suggest).toBe("Sabah (Non-Member)");
    expect(s.fromMemory).toBe(1);
  });

  it("looks a mapped column up by its mapped name, and a plain one by what was typed", () => {
    const b = staff();
    const [data, o] = b.sheets;
    const link = makeLink({ dc: 1, o, oc: 0 });
    expect(link.twice).toBe(1);
    const job = assign(makeMap(data, { dc: 1, o, oc: 0 }), "Sbah Member", [3], "Sabah (Member)").job;
    const maps = [settle(data, job, none)];
    const cols = plan(data, maps, [link], "new");
    expect(cols.map((c) => c.name)).toEqual(["Place (mapped)", "Code", "Rate"]);
    expect(data.rows.map((r) => cols[1].cell(r)?.t)).toEqual(["007", "007", undefined, undefined, "009", undefined, undefined]);
    expect(data.rows.map((r) => cols[1].missing(r))).toEqual([false, false, true, true, false, true, false]);
    const plain = plan(data, [], [link], "new");
    expect(data.rows.map((r) => plain[0].cell(r)?.t)).toEqual([undefined, undefined, undefined, undefined, "009", undefined, undefined]);

    const { puts } = changes(data, cols, { ...SAVE, miss: "text" });
    expect(puts.filter((p) => p.r === 7).map((p) => p.cell.t)).toEqual(["No match", "No match", "No match"]);
    expect(puts.some((p) => p.r === 8)).toBe(false);
    const copied = copyColumns(data, cols, "empty");
    expect(copied.text.split("\n")[1]).toBe("Sabah (Member)\t007\t12.5");
    expect(copied.html).toContain(`mso-number-format:"\\@"'>007`);
  });

  it("writes a formula only when Excel would find the same row", () => {
    const b = fromTables("x.xlsx", [["Data", [["Id", "Key"], [1, "Red"], [2, "Red "], [3, "R*d"], [4, "Blue"]]], ["It's a list", [["Key", "Code"], ["Red", "A"], ["R*d", "B"]]]]);
    const [data, o] = b.sheets;
    const link = makeLink({ dc: 1, o, oc: 0 });
    expect(canUseFormulas(data, [link])).toBe(true);
    const { puts } = changes(data, plan(data, [], [link], "new"), { ...SAVE, as: "formulas" });
    const by = new Map(puts.map((p) => [p.r, p]));
    expect(by.get(2)!.f).toBe(`IF($B2="","",IFERROR(INDEX('It''s a list'!$B$2:$B$3,MATCH($B2,'It''s a list'!$A$2:$A$3,0)),""))`);
    expect(by.get(3)).toMatchObject({ cell: { t: "A" } });
    expect(by.get(3)!.f).toBeUndefined();
    expect(by.get(4)!.f).toBeUndefined();
    expect(by.get(5)!.f).toContain("MATCH($B5");
    expect(canUseFormulas(data, [makeLink({ dc: 1, o: fromTables("y", [["L", [["Key"], ["Red"]]]]).sheets[0], oc: 0 })])).toBe(false);
  });

  it("writes row numbers the way people say them", () => {
    expect([rowsText([4]), rowsText([4, 9]), rowsText([1, 2, 3, 4, 5]), rowsText([1, 2, 3, 4, 5, 6])]).toEqual(["Row 4", "Rows 4 and 9", "Rows 1, 2, 3, 4 and 5", "Rows 1, 2, 3, 4 and 2 more"]);
  });
});

/* A file like Excel writes one, with the parts that are easy to break. */
const NS = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"`;
const SHEET = `<worksheet ${NS}><dimension ref="A1:D6"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><cols><col min="1" max="2" width="20" customWidth="1"/></cols><sheetData><row r="1" spans="1:4"><c r="A1" t="inlineStr"><is><t>Staff list</t></is></c></row><row r="3" spans="1:4" ht="20"><c r="A3" s="1" t="s"><v>0</v></c><c r="B3" s="1" t="s"><v>1</v></c><c r="C3" s="1" t="s"><v>2</v></c><c r="D3" s="3"/></row><row r="4"><c r="A4" t="s"><v>3</v></c><c r="B4" s="2"><v>45000</v></c><c r="C4"><f t="shared" ref="C4:C6" si="0">UPPER("re"&amp;"d")</f><v>1</v></c></row><row r="5"><c r="A5" t="s"><v>4</v></c><c r="B5" s="2"><v>45001</v></c><c r="C5"><f t="shared" si="0"/><v>2</v></c></row><row r="6"><c r="A6" t="b"><v>1</v></c><c r="C6"><f t="shared" si="0"/><v>3</v></c></row></sheetData><autoFilter ref="A3:C6"/><conditionalFormatting sqref="A1"/></worksheet>`;
async function excelFile(sheet = SHEET) {
  const z = new JSZip();
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  z.file("[Content_Types].xml", `<Types><Override PartName="/xl/calcChain.xml" ContentType="x.calcChain+xml"/><Override PartName="/xl/workbook.xml" ContentType="main"/></Types>`);
  z.file("xl/workbook.xml", `<workbook ${NS} xmlns:r="${rel}"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  z.file("xl/_rels/workbook.xml.rels", `<Relationships><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${rel}/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId4" Type="${rel}/calcChain" Target="calcChain.xml"/></Relationships>`);
  z.file("xl/sharedStrings.xml", `<sst><si><t>Name</t></si><si><t>Joined</t></si><si><t>Colour</t></si><si><r><t xml:space="preserve">Aina </t></r><r><rPr><b/></rPr><t>&amp; co</t></r><rPh sb="0" eb="1"><t>x</t></rPh></si><si><t>Mei</t></si></sst>`);
  z.file("xl/styles.xml", `<styleSheet ${NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\-mmm\\-yy"/></numFmts><cellXfs count="4"><xf numFmtId="0" fontId="0"/><xf numFmtId="0" fontId="1"/><xf numFmtId="164" fontId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2"><alignment wrapText="1"/></xf></cellXfs></styleSheet>`);
  z.file("xl/calcChain.xml", "<calcChain/>");
  z.file("xl/worksheets/sheet1.xml", sheet);
  return z.generateAsync({ type: "uint8array" });
}

describe("Excel files", () => {
  it("reads rows with Excel's row numbers, dates, formulas and headings lower down", async () => {
    const b = await readExcel(await excelFile(), "a.xlsx", "en-GB");
    const s = b.sheets[0];
    expect(s.head.r).toBe(3);
    expect(s.cols.map((c) => c.name)).toEqual(["Name", "Joined", "Colour"]);
    expect(s.width).toBe(3);
    expect(s.rows.map((r) => r.r)).toEqual([4, 5, 6]);
    expect(s.rows.map((r) => r.cells[0]?.t)).toEqual(["Aina & co", "Mei", "TRUE"]);
    expect(s.rows[0].cells[1]).toMatchObject({ t: "2023-03-15", n: 45000 });
    expect(shown(s.rows[0].cells[1])).toBe("15-Mar-23");
    expect(withHeadRow(s, 0)!.rows).toHaveLength(4);
    expect(withHeadRow(s, 4)).toBeNull();
  });

  it("changes only the cells it's given, and keeps number formats", async () => {
    const b = await readExcel(await excelFile(), "a.xlsx", "en-GB");
    const s = b.sheets[0];
    const date = s.rows[0].cells[1]!;
    const out = await saveBook(b, s, [{ r: 3, c: 3, cell: { t: "Start <1>", n: null } }, { r: 4, c: 3, cell: date }, { r: 5, c: 3, cell: { t: "", n: null }, f: `IF($A5="","",1&2)` }], [{ c: 3, w: 14 }], "en-GB");
    const z = await JSZip.loadAsync(out);
    const xml = await z.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(xml).toContain(`<c r="D3" s="3" t="inlineStr"><is><t xml:space="preserve">Start &lt;1&gt;</t></is></c>`);
    expect(xml).toContain(`<c r="D4" s="4"><v>45000</v></c>`);
    expect(xml).toContain(`<c r="D5" t="str"><f>IF($A5=&quot;&quot;,&quot;&quot;,1&amp;2)</f><v></v></c>`);
    expect(xml).toContain(`<col min="1" max="2" width="20" customWidth="1"/><col min="4" max="4" width="14" customWidth="1"/>`);
    expect(xml).toContain(`<row r="3" ht="20">`);
    expect(xml).toContain(`<f t="shared" ref="C4:C6" si="0">`);
    expect(xml).toContain(`<autoFilter ref="A3:C6"/><conditionalFormatting sqref="A1"/></worksheet>`);
    expect(xml).not.toContain("<dimension");
    expect(await z.file("xl/styles.xml")!.async("string")).toContain(`<cellXfs count="5">`);
    expect(z.file("xl/calcChain.xml")).toBeNull();
    expect(await z.file("[Content_Types].xml")!.async("string")).not.toContain("calcChain");
    expect(await z.file("xl/_rels/workbook.xml.rels")!.async("string")).not.toContain("calcChain");
    // Opening it again shows the new column, and the first file wasn't changed.
    const again = await readExcel(out, "b.xlsx", "en-GB");
    expect(again.sheets[0].cols.map((c) => c.name)).toEqual(["Name", "Joined", "Colour", "Start <1>"]);
    expect(shown(again.sheets[0].rows[0].cells[3])).toBe("15-Mar-23");
    expect((await readExcel(b.bytes!, "a.xlsx")).sheets[0].cols).toHaveLength(3);
  });

  it("keeps the values when the first cell of a filled-down formula is replaced", () => {
    const opts = { headRow: 3, widths: [], style: () => null };
    const xml = patchSheet(SHEET, [{ r: 4, c: 2, cell: { t: "Red", n: null } }], opts);
    expect(xml).not.toContain("<f");
    expect(xml).toContain(`<c r="C5"><v>2</v></c>`);
    expect(patchSheet(SHEET, [{ r: 5, c: 2, cell: { t: "Red", n: null } }], opts)).toContain(`<c r="C6"><f t="shared" si="0"/><v>3</v></c>`);
  });

  it("works when the tags have a prefix", async () => {
    const x = SHEET.replace(/<(\/?)(?=\w)/g, "<$1x:").replace("xmlns=", "xmlns:x=");
    const b = await readExcel(await excelFile(x), "a.xlsx");
    expect(b.sheets[0].rows).toHaveLength(3);
    expect(patchSheet(x, [{ r: 6, c: 1, cell: { t: "Hi", n: null } }], { headRow: 3, widths: [{ c: 4, w: 9 }], style: () => null })).toContain(`<x:c r="B6" t="inlineStr"><x:is><x:t xml:space="preserve">Hi</x:t></x:is></x:c><x:c r="C6">`);
  });

  it("adds a format that the file doesn't have", () => {
    const st = stylesPatcher(`<styleSheet><fonts/><cellXfs count="1"><xf numFmtId="0" fontId="0"/></cellXfs></styleSheet>`);
    expect(st.style(undefined, `"RM"#,##0`)).toBe("1");
    expect(st.style(undefined, `"RM"#,##0`)).toBe("1");
    expect(st.style(undefined, "0.00")).toBe("2");
    expect(st.xml()).toBe(`<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;RM&quot;#,##0"/></numFmts><fonts/><cellXfs count="3"><xf numFmtId="0" fontId="0"/><xf numFmtId="164" fontId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`);
  });

  it("says why an old or broken file won't open", async () => {
    await expect(readExcel(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), "a.xls")).rejects.toThrow(/older .xls/);
    await expect(readExcel(new Uint8Array([1, 2, 3]), "a.xlsx")).rejects.toThrow(/doesn’t open/);
  });

  it("makes a workbook from pasted cells and reads it back", async () => {
    const b = fromTables("pasted.xlsx", [["Data", textRows("Id\tPlace\n007\tSabah, KK\n12\t\"a \"\"b\"\"\"\n")]]);
    const s = b.sheets[0];
    const out = await readExcel(await saveBook(b, s, [{ r: 1, c: 2, cell: { t: "New", n: null } }], [{ c: 2, w: 10 }]), "x.xlsx");
    const t: SheetTable = out.sheets[0];
    expect(t.cols.map((c) => c.name)).toEqual(["Id", "Place", "New"]);
    expect(t.rows.map((r) => r.cells.map((c) => c?.t))).toEqual([["007", "Sabah, KK"], ["12", 'a "b"']]);
    expect(t.rows[1].cells[0]!.n).toBe(12);
  });
});
