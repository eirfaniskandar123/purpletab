import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { fromTables, saveBook, type SheetTable } from "@/lib/match/table";
import { type Act, changeList, coveredWords, coverText, dateOrder, findLeaks, groupPeople, guessKind, ideas, type Kind, keyTable, makeFinder, maker, makeTable, type Plan, readDate, standOut, startPlan } from "./personal";

const HEAD = ["Name", "Email", "Phone", "IC number", "Date of birth", "Postcode", "State", "Sex", "Visit date", "Score", "Comments"];
const ROWS = [
  ["Aina Sofea binti Ali", "aina.s@example.com", "012-555 0101", "950412-00-0101", "1995-04-12", "50480", "Kuala Lumpur", "F", "2026-09-03", "71", "Slept better this month."],
  ["Tan Mei Ling", "meiling@example.com", "012-555 0105", "930915-00-0105", "1993-09-15", "47820", "Selangor", "F", "2026-09-05", "77", "Send it to MEILING@example.com please, says tan."],
  ["Daniel Lim", "dlim@example.com", "+60 12-555 0102", "881130-00-0102", "1988-11-30", "50470", "Kuala Lumpur", "M", "2026-09-03", "64", "Call me on 0125550102 or (012) 555-0102."],
  ["Siti Núr", "s.nur@example.com", "0125550110", "870314000110", "31/02/1987", "5000", "Selangor", "F", "soon", "73", "Siti's IC is 870314-00-0110. Lim came too."],
  ["AINA SOFEA BINTI ALI", "aina.s@example.com", "012-555 0101", "950412 00 0101", "1995-04-12", "50480", "Kuala Lumpur", "F", "2026-10-01", "76", "Second visit, ali called."],
];
const sheet = (head: string[], rows: string[][]) => fromTables("study.csv", [["study", [head, ...rows]]]).sheets[0];
const run = (s: SheetTable, change: (p: Plan) => void = () => {}, extra: string[] = []) => {
  const plan = startPlan(s, 2026);
  change(plan);
  const people = groupPeople(s, plan);
  const f = makeFinder(s, plan.cols, extra);
  const m = maker(s, plan, people, f, new Map());
  return { plan, people, f, m, made: makeTable(s, plan, m) };
};
const set = (p: Plan, name: string, act: Act, kind?: Kind) => Object.assign(p.cols.find((c) => c.name === name)!, { act, ...(kind && { kind }) });

describe("what a column holds", () => {
  it("reads English and Malay headings", () => {
    const k = (h: string, v: string[] = ["x", "y"]) => guessKind(h, v, 2026);
    expect(k("Nama Penuh", ["Aina", "Tan"])).toBe("name");
    expect(k("No. Kad Pengenalan", ["A1", "A2"])).toBe("id");
    expect(k("Tarikh Lahir", ["1/2/1990", "3/4/1991"])).toBe("birth");
    expect(k("Tempat Lahir", ["Ipoh", "Muar"])).toBe("area");
    expect(k("Alamat")).toBe("address");
    expect(k("Poskod", ["50480", "47820"])).toBe("post");
    expect(k("Jantina", ["L", "P"])).toBe("sex");
    expect(k("Umur", ["21", "34"])).toBe("age");
    expect(k("patientName", ["Aina", "Tan"])).toBe("name");
    expect(k("Company name", ["Acme", "Beta"])).toBe("about");
    expect(k("Bangsa")).toBe("about");
  });
  it("goes by the values when the heading says nothing, or something else", () => {
    expect(guessKind("Q1", ["a@example.com", "b@example.com", ""])).toBe("email");
    expect(guessKind("Column B", ["950412-00-0101", "881130000102"])).toBe("id");
    expect(guessKind("Ref", ["20190011", "20190012", "20190345", "20180001"])).toBe("id");
    expect(guessKind("Q2", ["Aina Sofea", "Tan Mei Ling", "Daniel Lim", "Siti Nur"])).toBe("name");
    expect(guessKind("Q3", ["012-555 0101", "+60 12 555 0102"])).toBe("phone");
    expect(guessKind("Participant", ["1", "2", "3"])).toBe("id");
    expect(guessKind("Q4", ["I would like to have more time for this.", "No"])).toBe("text");
    expect(guessKind("Score", ["71", "64.5", "80"])).toBe("number");
    expect(guessKind("Group", ["A", "B", "A", "B"])).toBe("other");
  });
});

describe("dates", () => {
  it("reads the ways people write them, and never guesses", () => {
    expect(readDate("2026-09-03 10:15", "dmy", 2026)).toEqual({ y: 2026, m: 9, d: 3 });
    expect(readDate("3/9/2026", "dmy", 2026)).toEqual({ y: 2026, m: 9, d: 3 });
    expect(readDate("3/9/2026", "mdy", 2026)).toEqual({ y: 2026, m: 3, d: 9 });
    expect(readDate("12 Ogos 95", "dmy", 2026)).toEqual({ y: 1995, m: 8, d: 12 });
    expect(readDate("March 4, 2025", "dmy", 2026)).toEqual({ y: 2025, m: 3, d: 4 });
    for (const bad of ["31/02/1987", "13/13/2020", "soon", "2026", "around 3/9/2026", ""]) expect(readDate(bad, "dmy", 2026)).toBeNull();
  });
  it("knows which comes first, or says it isn't sure", () => {
    expect(dateOrder(["3/9/2026", "25/9/2026"])).toEqual({ order: "dmy", sure: true, any: true });
    expect(dateOrder(["3/9/2026", "9/25/2026"])).toEqual({ order: "mdy", sure: true, any: true });
    expect(dateOrder(["3/9/2026"]).sure).toBe(false);
    expect(dateOrder(["2026-09-03"]).sure).toBe(true);
  });
});

describe("the new file", () => {
  const s = sheet(HEAD, ROWS);
  it("starts with safe choices", () => {
    expect(Object.fromEntries(startPlan(s, 2026).cols.map((c) => [c.name, c.act]))).toEqual({ Name: "code", Email: "drop", Phone: "drop", "IC number": "drop", "Date of birth": "ten", Postcode: "two", State: "keep", Sex: "keep", "Visit date": "shift", Score: "keep", Comments: "cover" });
  });
  it("gives one person one code, by their ID number and not how the name was typed", () => {
    const { made, people } = run(s);
    expect(people.count).toBe(4);
    expect(made.rows[0][0]).toMatch(/^P0[1-4]$/);
    expect(made.rows[4][0]).toBe(made.rows[0][0]);
    expect(new Set(made.rows.map((r) => r[0])).size).toBe(4);
  });
  it("leaves out what it can't read, and counts it", () => {
    const { made, plan } = run(s);
    const at = (n: string) => made.headers.indexOf(n);
    expect(made.rows[3][at("Date of birth")]).toBe("");
    expect(made.rows[3][at("Visit date")]).toBe("");
    expect([...made.lost].map(([c, n]) => [plan.cols.find((x) => x.c === c)!.name, n])).toEqual([["Date of birth", 1], ["Visit date", 1]]);
    // Excel drops the zero in front of 05000.
    expect(made.rows[3][at("Postcode")]).toBe("05•••");
    const odd = run(sheet(["Email", "Age", "Postcode"], [["not an email", "about 40", "?"], ["a@example.com", "93", "50480"], ["b@example.com", "34", "50480"]]), (p) => (set(p, "Email", "mask"), set(p, "Age", "band", "age")));
    expect(odd.made.rows).toEqual([["", "", ""], ["a•••@example.com", "90 or over", "50•••"], ["b•••@example.com", "30–39", "50•••"]]);
  });
  it("moves all dates of one person by the same number of days, into the past", () => {
    const { made, people } = run(s);
    const at = made.headers.indexOf("Visit date");
    const day = (i: number) => Date.parse(made.rows[i][at]) / 864e5;
    expect(day(4) - day(0)).toBe(28);
    expect(day(0)).toBe(Date.parse("2026-09-03") / 864e5 + people.days[people.of[0]]);
    expect(people.days.every((d) => d <= -30 && d >= -365)).toBe(true);
  });
  it("covers emails, numbers and names in comments, short and small letters too", () => {
    const c = run(s).made.rows.map((r) => r.at(-1));
    expect(c).toEqual(["Slept better this month.", "Send it to [removed] please, says [removed].", "Call me on [removed] or [removed].", "[removed] IC is [removed]. [removed] came too.", "Second visit, [removed] called."]);
  });
  it("has nothing of the original left, in the CSV cells or anywhere in the Excel file", async () => {
    const { made, plan, f } = run(s);
    expect(findLeaks(s, plan, made, f)).toEqual([]);
    const b = fromTables("new.xlsx", [["Data", [made.headers, ...made.rows]]]);
    const zip = await JSZip.loadAsync(await saveBook(b, b.sheets[0], [], []));
    const all = (await Promise.all(Object.values(zip.files).map((x) => x.async("string")))).join("\n").toLowerCase();
    for (const r of ROWS) for (const w of [...r[0].toLowerCase().split(" ").filter((x) => x !== "binti"), r[1], r[2], r[3], r[4]]) expect(all).not.toMatch(new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.+()]/g, "\\$&").toLowerCase()}(?![\\p{L}\\p{N}])`, "u"));
    expect(all).not.toContain("study");
  });
  it("finds what's left when a column is guessed wrongly", () => {
    const wrong = sheet(["Name", "Phone", "Spare"], [["Aina Sofea", "0125550101", "0125550101"], ["Daniel Lim", "0125550102", "ask daniel lim"], ["Tan Mei Ling", "0125550103", "ok"]]);
    const { made, plan, f } = run(wrong, (p) => set(p, "Spare", "keep", "other"));
    expect(findLeaks(wrong, plan, made, f).map((l) => [l.row, l.col, l.what])).toEqual([[0, "Spare", "a phone number"], [1, "Spare", "a name"]]);
  });
  it("gives an interviewer codes of their own", () => {
    const t = sheet(["Name", "Email", "Interviewer"], [["Aina Sofea", "a@example.com", "Ben Chong"], ["Daniel Lim", "b@example.com", "Ben Chong"], ["Siti Nur", "c@example.com", "Mary Wong"], ["Adam Lee", "d@example.com", "Mary Wong"]]);
    const { made, people, plan, m } = run(t);
    expect(made.rows[0][1]).toBe(made.rows[1][1]);
    expect(made.rows[2][1]).toBe(made.rows[3][1]);
    expect(made.rows[0][1]).toMatch(/^I0[12]$/);
    const key = keyTable(t, plan, people, m);
    // Another change to the plan keeps the codes, so the key file still fits.
    expect(makeTable(t, plan, maker(t, { ...plan }, people, makeFinder(t, plan.cols), new Map())).rows).toEqual(made.rows);
    expect(key.headers).toEqual(["Code", "Name", "Email", "Interviewer"]);
    expect(key.rows).toHaveLength(6);
    expect(key.rows.find((r) => r[0] === made.rows[0][1])).toEqual([made.rows[0][1], "", "", "Ben Chong"]);
    expect(key.rows.find((r) => r[0] === made.rows[2][0])).toEqual([made.rows[2][0], "Siti Nur", "c@example.com", ""]);
  });
  it("doesn't join people who have no ID number", () => {
    const t = sheet(["IC number", "Name"], [...Array.from({ length: 18 }, (_, i) => [`9504120001${10 + i}`, `Person ${"ABCDEFGHIJKLMNOPQR"[i]}`]), ["", "Aina Sofea"], ["", "Daniel Lim"]]);
    const { people, plan } = run(t);
    expect(plan.who).toBe(0);
    expect(people.of[18]).not.toBe(people.of[19]);
  });
});

describe("standing out", () => {
  it("counts people with a mix nobody else has, and suggests what helps", () => {
    const t = sheet(["Name", "State", "Sex"], [["A One", "Johor", "M"], ["B Two", "Selangor", "F"], ["C Three", "Selangor", "F"], ["D Four", "Selangor", "M"], ["E Five", "Selangor", "M"]]);
    const { plan, people, m } = run(t);
    const n = standOut(t, plan, people, m);
    expect(n).toBe(1);
    expect(ideas(t, plan, people, m, n).map((i) => [i.col.name, i.act, i.leaves])).toEqual([["State", "drop", 0]]);
  });
  it("writes a list of changes with no value from the file in it", () => {
    const s = sheet(HEAD, ROWS);
    const { plan, made, people, m } = run(s);
    const text = changeList(s, plan, made, people, m, 2, "22 December 2026");
    expect(text).toContain("- Name: Swapped for a code");
    expect(text).toContain("- Date of birth: Only the ten years are kept. 1 value couldn't be read and is blank.");
    for (const r of ROWS) for (const i of [0, 1, 2, 3, 4, 5]) expect(text).not.toContain(r[i]);
  });
});

describe("words in comments", () => {
  const s = sheet(["Name"], [["May Wong"], ["Farid bin Hakim"], ["Tan Mei Ling"]]);
  const f = makeFinder(s, startPlan(s, 2026).cols);
  it("covers an everyday word only when it's written as a name", () => {
    expect(coveredWords("You may ask May about it", f)).toEqual([3]);
    expect(coveredWords("the bin is full", f)).toEqual([]);
  });
  it("keeps the full stop, and dates", () => {
    expect(coverText("Ask Farid Hakim. Or tan!", coveredWords("Ask Farid Hakim. Or tan!", f))).toBe("Ask [removed]. Or [removed]!");
    expect(coveredWords("Came on 2026-09-03 and 03/09/2026", f)).toEqual([]);
  });
  it("covers a word chosen by hand everywhere", () => {
    expect(coveredWords("with kak Ros, and ros again", makeFinder(s, startPlan(s, 2026).cols, ["ros"]))).toEqual([2, 4]);
  });
  it("handles thousands of comments quickly", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => [`Person${i} Family${i}`, `Person${i} said that Family${(i * 7) % 5000} would call 012-555 ${1000 + i} later on in the week.`]);
    const big = sheet(["Name", "Comments"], rows);
    const t = performance.now();
    const { made, plan, f } = run(big);
    expect(findLeaks(big, plan, made, f)).toEqual([]);
    expect(made.rows[10][1]).toBe("[removed] said that [removed] would call [removed] later on in the week.");
    expect(performance.now() - t).toBeLessThan(6000);
  });
});
