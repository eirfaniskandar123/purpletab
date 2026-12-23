import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { fromTables, readExcel, saveBook } from "../src/lib/match/table";
import { pick, watchErrors } from "./helpers";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The bar with Back and Next. */
const foot = (page: Page) => page.locator("[data-foot]");
const next = (page: Page) => foot(page).getByRole("button", { name: /^Next/ }).click();
const step = (page: Page, name: string) => page.getByRole("list", { name: "Steps" }).getByRole("button", { name: new RegExp(name) });
const job = (page: Page, name: string) => page.getByRole("region", { name: "What do you want to do?" }).getByRole("checkbox", { name });
const ask = (page: Page, typed: string) => page.locator(`[data-ask="${typed}"]`);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name, level: 2 });

/** Choose a name in one of the searchable lists. */
async function choose(page: Page, list: Locator, search: string) {
  await list.click();
  await page.keyboard.type(search);
  await page.keyboard.press("Enter");
}
async function saved(page: Page) {
  const wait = page.waitForEvent("download");
  await foot(page).getByRole("button", { name: /^Download/ }).click();
  const d = await wait;
  return { name: d.suggestedFilename(), bytes: await readFile(await d.path()) };
}
/** The rows of the first sheet in a saved file, as text. */
const rowsOf = async (bytes: Buffer, sheet = 0) => (await readExcel(new Uint8Array(bytes), "x.xlsx")).sheets[sheet].all.map((r) => r.cells.map((c) => c?.t ?? ""));

/** A workbook with a title line, headings on row 3 and a list with codes like 007. */
async function staffFile() {
  const b = fromTables("staff.xlsx", [
    ["Staff", [["Staff list 2026"], [], ["Staff no", "Place", "Score"], ["S1", "Sabah Member", 1], ["S2", "Sbah Member", 2], ["S3", "Sabah", 3], ["S4", "Sabah", 3], ["S5", "Mars", 2], ["S6", "", 1]]],
    ["Places", [["Place", "Code", "Rate"], ["Sabah (Member)", "007", 12.5], ["Sabah (Non-Member)", "008", 10], ["Sarawak (Member)", "009", 11]]],
  ]);
  return { name: "staff.xlsx", mimeType: XLSX, buffer: Buffer.from(await saveBook(b, b.sheets[0], [], [])) };
}

test("Match data: what to do is chosen at the top, and a job that's off is gone", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/match-data");
  await expect(heading(page, "What do you want to do?")).toBeVisible();
  await expect(job(page, "Map data")).toBeChecked();
  await expect(job(page, "Match data")).toBeChecked();

  // Turned off before a file is open, it stays off after.
  await job(page, "Map data").click();
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("region", { name: "Match data", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Map data", exact: true })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Steps" }).getByRole("listitem")).toHaveCount(3);

  await job(page, "Map data").click();
  await expect(page.getByRole("region", { name: "Map data", exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Steps" }).getByRole("listitem")).toHaveCount(4);
  await job(page, "Match data").click();
  await expect(page.getByRole("region", { name: "Match data", exact: true })).toHaveCount(0);
  await job(page, "Map data").click();
  await expect(page.getByText("Tick at least one to go on.")).toBeVisible();
  await expect(foot(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Match data: the sample from start to finish", async ({ page, context }) => {
  const errors = watchErrors(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/match-data");
  await page.getByRole("button", { name: "Try a sample" }).click();
  const map = page.getByRole("region", { name: "Map data", exact: true });
  await expect(map.getByRole("combobox", { name: "Column to map", exact: true })).toHaveCount(2);
  await expect(map).toContainText("Outlets › Outlet");
  await expect(page.getByRole("region", { name: "Match data", exact: true })).toContainText("You can bring Code, Region, Delivery fee.");

  // Every row is counted once.
  await next(page);
  await expect(heading(page, /answers to check/)).toBeFocused();
  const sum = page.locator("[data-total]");
  await expect(sum).toContainText(/with a name, \d+ to check.*180/);
  const before = await heading(page, /answers to check/).innerText();
  await page.getByRole("button", { name: /^Yes to the \d+ clear ones/ }).click();
  await expect(heading(page, /answers to check/)).not.toHaveText(before);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(heading(page, before)).toBeVisible();
  await page.getByRole("button", { name: /^Yes to the \d+ clear ones/ }).click();

  // "Johor" is two outlets: give its rows their own names, with the keyboard, in the panel.
  await ask(page, "Johor").getByRole("button", { name: /^See the rows/ }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("7 rows in Orders");
  const picks = panel.getByRole("combobox", { name: /^Name for row/ });
  await choose(page, picks.nth(0), "johor (w");
  await expect(panel).toBeVisible();
  await expect(picks.nth(0)).toHaveText("Johor (Warehouse)");
  await expect(picks.nth(0)).toBeFocused();
  // Esc closes the list first, and then the panel.
  await picks.nth(1).click();
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();
  // A click works as well as the keyboard.
  await picks.nth(1).click();
  await panel.getByRole("option", { name: "Johor (Warehouse)" }).first().click();
  await expect(picks.nth(1)).toHaveText("Johor (Warehouse)");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(ask(page, "Johor")).toContainText("5 rows");
  await choose(page, ask(page, "Johor").getByRole("combobox"), "johor (s");
  await expect(ask(page, "Johor")).toHaveCount(0);

  const names = page.getByRole("region", { name: "All names" });
  await names.getByRole("textbox", { name: "Find a name" }).fill("johor");
  await expect(names.locator('[data-name="Johor (Warehouse)"]')).toContainText("Chosen row by row");
  await expect(names.getByRole("textbox", { name: "Find a name" })).toBeFocused();
  await names.getByRole("textbox", { name: "Find a name" }).fill("");

  // One that isn't in the list stays as typed, the rest get a yes.
  await ask(page, "Bangkok").getByRole("combobox").click();
  await page.getByRole("option", { name: "Leave as typed" }).click();
  await expect(ask(page, "Penang Shop")).toContainText("No name has all of these words");
  await choose(page, ask(page, "Penang Shop").getByRole("combobox"), "penang (s");
  const yes = page.locator("[data-ask]").getByRole("button", { name: /^Yes, / });
  while (await yes.count()) await yes.first().click();
  await expect(heading(page, "Nothing left to check")).toBeVisible();
  await expect(sum).toContainText(/178 with a name, 2 left as typed.*180/);

  await page.getByRole("group", { name: "Columns to map" }).getByRole("button", { name: /^Product type/ }).click();
  await page.getByRole("button", { name: /^Yes/ }).first().click();
  await expect(heading(page, "Every row has a name")).toBeVisible();

  await next(page);
  const outlets = page.getByRole("region", { name: "Outlets", exact: true });
  await expect(outlets).toContainText("using the mapped names. Found for 178 of 180 rows.");
  await expect(outlets).toContainText("2 rows have no match yet");
  await outlets.getByRole("checkbox", { name: "Region" }).click();

  await next(page);
  await expect(page.getByRole("region", { name: "Orders", exact: true })).toContainText("6 new columns");
  await page.getByRole("button", { name: "Say “No match”" }).click();
  await page.getByRole("button", { name: "No match 2" }).click();
  await expect(page.locator("[data-preview] tbody tr")).toHaveCount(2);
  const file = await saved(page);
  expect(file.name).toBe("sample-orders-matched.xlsx");
  const rows = await rowsOf(file.bytes);
  expect(rows[0].slice(5)).toEqual(["Outlet (mapped)", "Product type (mapped)", "Code", "Delivery fee", "Account", "Manager"]);
  expect(rows).toHaveLength(181);
  const kl = rows.find((r) => r[2] === "KL")!;
  expect(kl.slice(5, 9)).toEqual(["Kuala Lumpur HQ", expect.any(String), "KL-01", "6"]);
  expect(rows.find((r) => r[2] === "Bangkok")!.slice(5, 9)).toEqual(["No match", expect.any(String), "No match", "No match"]);

  await foot(page).getByRole("button", { name: /^Copy/ }).click();
  await expect(page.getByText("Copied. In Excel, click cell F1 and paste.")).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).split("\n")).toHaveLength(181);
  // Choices on the sample aren't kept.
  expect(await page.evaluate(() => localStorage.getItem("localtab-match-choices"))).toBeNull();
  expect(errors).toEqual([]);
});

test("Match data: your own file, formulas, and next month's file", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/match-data");
  const input = page.locator('input[type="file"]:not([data-memory])').first();
  await input.setInputFiles([await staffFile()]);
  await expect(page.getByText("staff.xlsx")).toBeVisible();
  // Score and Rate both hold small numbers, and aren't taken for a pair.
  await expect(page.getByRole("region", { name: "Match data", exact: true }).getByRole("combobox", { name: "Column to match", exact: true })).toHaveCount(1);

  await next(page);
  await expect(ask(page, "Sbah Member")).toContainText("Row 5");
  await expect(ask(page, "Sabah")).toContainText("Rows 6 and 7");
  await ask(page, "Sbah Member").getByRole("button", { name: /^Yes/ }).click();
  await ask(page, "Sabah").getByRole("button", { name: /^See the rows/ }).click();
  await choose(page, page.getByRole("dialog").getByRole("combobox", { name: "Name for row 6" }), "non");
  await page.getByRole("button", { name: "Done" }).click();
  await step(page, "Download").click();

  const values = await rowsOf((await saved(page)).bytes);
  expect(values.map((r) => r.slice(3))).toEqual([[], ["Place (mapped)", "Code", "Rate"], ["Sabah (Member)", "007", "12.5"], ["Sabah (Member)", "007", "12.5"], ["Sabah (Non-Member)", "008", "10"], [], [], []]);

  await page.getByRole("button", { name: "Excel formulas" }).click();
  await page.getByRole("button", { name: "Over the original" }).click();
  const zip = await JSZip.loadAsync((await saved(page)).bytes);
  const xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  expect(xml).toContain("Sabah (Non-Member)");
  expect(xml).toContain(`<f>IF($B5=&quot;&quot;,&quot;&quot;,IFERROR(INDEX('Places'!$B$2:$B$4,MATCH($B5,'Places'!$A$2:$A$4,0)),&quot;&quot;))</f><v>007</v>`);
  expect(xml).toContain("Staff list 2026");

  // Opened again, the same answer is filled in, and the unclear one is asked again.
  await page.reload();
  await input.setInputFiles([await staffFile()]);
  await next(page);
  await expect(page.getByText("1 answer filled in from last time.")).toBeVisible();
  await expect(ask(page, "Sabah")).toContainText("Could be more than one");

  // Saved choices can be kept as a file, forgotten and opened again.
  const choices = page.getByRole("button", { name: /^Saved choices/ });
  await choices.click();
  const wait = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /^Save as an Excel file/ }).click();
  const file = await (await wait).path();
  await choices.click();
  await page.getByRole("menuitem", { name: /^Forget them/ }).click();
  await expect(ask(page, "Sbah Member")).toBeVisible();
  await page.locator("input[data-memory]").setInputFiles({ name: "choices.xlsx", mimeType: XLSX, buffer: await readFile(file) });
  await expect(page.getByText("1 choice added.")).toBeVisible();
  await expect(ask(page, "Sbah Member")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Match data: two files matched by number, pasted cells, and files it can't open", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/match-data");
  const input = page.locator('input[type="file"]:not([data-memory])').first();
  await input.setInputFiles({ name: "old.xls", mimeType: "application/vnd.ms-excel", buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]) });
  await expect(page.getByText(/old\.xls can’t be opened: it’s an older \.xls file/)).toBeVisible();

  const csv = (name: string, text: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
  await input.setInputFiles([csv("staff.csv", "Staff no,Name\n101,Aina\n102,Mei\n109,Raj\n")]);
  await expect(page.getByText("Now add the sheet with your list.")).toBeVisible();
  await page.locator('input[type="file"]:not([data-memory])').first().setInputFiles([csv("bank.csv", "Staff no,Bank,Branch\n102,Maybank,KL\n101,CIMB,JB\n109,RHB,PG\n110,HLB,KK\n")]);
  await expect(page.getByRole("region", { name: "Match data", exact: true })).toContainText("bank › Staff no");
  await expect(page.getByText("Nothing needs mapping.")).toBeVisible();
  await next(page);
  await expect(page.getByRole("region", { name: "bank", exact: true })).toContainText("Found for all 3 rows.");
  await next(page);
  await expect(page.getByText("Excel formulas need both sheets in one file.")).toBeVisible();
  const file = await saved(page);
  expect(file.name).toBe("staff-matched.xlsx");
  expect(await rowsOf(file.bytes)).toEqual([["Staff no", "Name", "Bank", "Branch"], ["101", "Aina", "CIMB", "JB"], ["102", "Mei", "Maybank", "KL"], ["109", "Raj", "RHB", "PG"]]);

  await step(page, "Set up").click();
  // Another column can be chosen by hand.
  await pick(page, "Column to match", "Name");
  await expect(page.getByRole("combobox", { name: "Column to match", exact: true })).toHaveText("Name");
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await page.getByLabel("Your data").fill("Id\tPlace\n1\tkuala lumpur\n2\tPenang\n3\tPennang");
  await page.getByLabel("Your list, or the sheet").fill("Place\tCode\nKuala Lumpur\tA1\nPenang\tA2\n");
  await page.getByRole("button", { name: "Use these" }).click();
  await next(page);
  await expect(heading(page, "1 answer to check")).toBeVisible();
  await ask(page, "Pennang").getByRole("button", { name: /^Yes/ }).click();
  await expect(heading(page, "Every row has a name")).toBeFocused();
  expect(errors).toEqual([]);
});

test("a spreadsheet dropped on the home page opens in Match data", async ({ page }) => {
  await page.goto("/");
  const { buffer, name } = await staffFile();
  const data = await page.evaluateHandle(([b64, n]) => {
    const t = new DataTransfer();
    t.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n));
    return t;
  }, [buffer.toString("base64"), name] as const);
  await page.dispatchEvent("body", "dragover", { dataTransfer: data });
  await page.dispatchEvent("body", "drop", { dataTransfer: data });
  await page.getByRole("button", { name: /^All \d+ tools for this file$/ }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Match data/ }).or(page.getByRole("dialog").getByRole("button", { name: /Match data/ })).first().click();
  await expect(page).toHaveURL(/match-data/);
  await expect(page.getByText("staff.xlsx")).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("Match data: nothing is wider than the screen", async ({ page }) => {
    await page.goto("/match-data");
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await fits();
    await page.getByRole("button", { name: "Try a sample" }).click();
    await expect(foot(page)).toBeVisible();
    await fits();
    await next(page);
    await expect(heading(page, /answers to check/)).toBeVisible();
    await fits();
    await ask(page, "Johor").getByRole("button", { name: /^See the rows/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await fits();
    await page.getByRole("button", { name: "Done" }).click();
    await next(page);
    await fits();
    await next(page);
    await fits();
  });
});
