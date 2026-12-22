import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

// Windows-1252 bytes (é = 0xE9), semicolons and a repeated row, like a CSV saved by Excel in Europe.
const EXCEL_CSV = Buffer.concat([Buffer.from("name;price;zip\r\nCaf"), Buffer.from([0xe9]), Buffer.from(";3,50;01100\r\nTea;2;20000\r\nTea;2;20000\r\n")]);

test("CSV studio: reads an Excel CSV, cleans, sorts and downloads", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/csv-studio");
  await page.locator('input[type="file"]').setInputFiles({ name: "menu.csv", mimeType: "application/vnd.ms-excel", buffer: EXCEL_CSV });
  const data = page.getByRole("region", { name: "Your data" });
  await expect(data).toContainText("3 rows · 3 columns");
  await expect(data).toContainText("Windows-1252");
  await expect(page.getByRole("combobox", { name: "Separator", exact: true })).toContainText("Detect (semicolon)");
  const table = page.getByRole("region", { name: "Table" });
  await expect(table.getByRole("cell", { name: "Café" })).toBeVisible();
  await expect(table.getByRole("cell", { name: "01100" })).toBeVisible();

  await page.getByLabel("Remove repeated rows").click();
  await expect(table).toContainText("1 repeated row removed");
  await expect(table.getByRole("row")).toHaveCount(3);

  await table.getByRole("button", { name: "name" }).click();
  await expect(table.getByRole("row").nth(1)).toContainText("Café");
  await table.getByRole("button", { name: "name" }).click();
  await expect(table.getByRole("row").nth(1)).toContainText("Tea");

  await page.getByRole("button", { name: "price", pressed: true }).click();
  await expect(table.getByRole("columnheader")).toHaveCount(3);

  await page.getByLabel("Search rows").fill("caf");
  await expect(table).toContainText("1 row doesn't match the search");

  await page.getByLabel("Made for Excel").click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  expect(download.suggestedFilename()).toBe("menu-clean.csv");
  expect(readFileSync(await download.path(), "utf8")).toBe("\ufeffname,zip\r\nCafé,01100\r\n");
  expect(errors).toEqual([]);
});

test("CSV studio: explains a workbook and takes pasted rows", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/csv-studio");
  await page.locator('input[type="file"]').setInputFiles({ name: "book.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from("PK") });
  await expect(page.getByRole("alert").filter({ hasText: "workbook" })).toContainText("spreadsheet workbook");
  await page.getByLabel("Or paste rows").fill("Name\tAge\nAna\t31\nBo\t40");
  await page.getByRole("button", { name: "Use pasted text" }).click();
  await expect(page.getByRole("region", { name: "Your data" })).toContainText("2 rows · 2 columns");
  await expect(page.getByRole("combobox", { name: "Separator", exact: true })).toContainText("Detect (tab)");
  expect(errors).toEqual([]);
});

test("CSV to JSON: keeps numbers and leading zeros", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/csv-to-json");
  await page.getByRole("button", { name: "Try a sample" }).click();
  const json = page.getByLabel("JSON", { exact: true });
  await expect(json).toContainText('"spent": 129.50');
  await expect(json).toContainText('"zip": "01100"');
  await expect(json).toContainText('"active": true');
  await expect(json).toContainText('"spent": null');
  await page.getByRole("button", { name: "One row per line" }).click();
  await expect(json).toContainText('{"name":"Ana Silva","email":"ana@example.com"');
  await page.getByLabel("Numbers and true/false as values").click();
  await expect(json).toContainText('"spent":"129.50"');
  await page.getByRole("button", { name: "Arrays" }).click();
  await expect(json).toContainText('["name", "email", "city"');
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download JSON" }).click()]);
  expect(download.suggestedFilename()).toBe("customers.json");
  expect(JSON.parse(readFileSync(await download.path(), "utf8"))).toHaveLength(7);
  expect(errors).toEqual([]);
});

test("CSV to SQL: types, dialects and escaping", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/csv-to-sql");
  await page.getByLabel("Or paste rows").fill("id,name,zip\n1,O'Neil,01100\n2,C:\\temp,");
  await page.getByRole("button", { name: "Use pasted text" }).click();
  const sql = page.getByLabel("SQL", { exact: true });
  await expect(page.getByLabel("Table name")).toHaveValue("pasted");
  await expect(sql).toContainText('CREATE TABLE "pasted" (');
  await expect(sql).toContainText('"zip" TEXT');
  await expect(sql).toContainText("(1, 'O''Neil', '01100')");
  await expect(sql).toContainText("(2, 'C:\\temp', NULL)");
  await page.getByRole("button", { name: "MySQL" }).click();
  await expect(sql).toContainText("CREATE TABLE `pasted` (");
  await expect(sql).toContainText("(2, 'C:\\\\temp', NULL)");
  await page.getByLabel("Table name").fill("people");
  await page.getByLabel("Add CREATE TABLE").click();
  await expect(sql).not.toContainText("CREATE TABLE");
  await expect(sql).toContainText("INSERT INTO `people` (`id`, `name`, `zip`) VALUES");
  expect(errors).toEqual([]);
});

test("Excel & data section page lists the CSV tools", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/data-tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Excel & data tools");
  for (const name of ["Combine Excel files", "PDF to Excel", "CSV studio", "JSON studio", "CSV to JSON", "JSON to TypeScript", "CSV to SQL"]) await expect(page.getByRole("link", { name: new RegExp(`^${name}`) }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("JSON studio: tree, search, paths and a table as CSV", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/json-studio");
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("region", { name: "Your data" })).toContainText("Valid JSON");
  const tree = page.getByRole("tree", { name: "JSON tree" });
  await expect(tree.getByRole("treeitem", { name: "orders", exact: true })).toBeVisible();
  // Level 3 starts folded.
  await expect(tree.getByText("Lisbon")).toHaveCount(0);

  await page.getByRole("button", { name: "orders · 3" }).click();
  const sel = page.getByRole("region", { name: "Selected value" });
  await expect(page.getByLabel("Path", { exact: true })).toHaveText("data.orders");
  await expect(sel).toContainText("3 rows · 7 columns");
  await expect(sel.getByRole("columnheader", { name: "customer.city" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), sel.getByRole("button", { name: "Download CSV" }).click()]);
  expect(download.suggestedFilename()).toBe("orders.csv");
  const csv = readFileSync(await download.path(), "utf8");
  expect(csv.split("\r\n")[0]).toBe("\ufeffid,customer.name,customer.city,total,paid,items,note");
  expect(csv).toContain('1043,Chen Li,Shanghai,67.25,true,"[""Ulysses"",""Middlemarch"",""Kindred""]",Gift wrap');

  await page.getByLabel("Search keys and values").fill("gift");
  const results = page.getByRole("list", { name: "Search results" });
  await results.getByRole("button", { name: /data\.orders\[2\]\.note/ }).click();
  await expect(page.getByLabel("Path", { exact: true })).toHaveText("data.orders[2].note");
  await expect(page.getByLabel("Value", { exact: true })).toHaveText('"Gift wrap"');
  await page.getByLabel("Search keys and values").fill("");
  await expect(tree.getByRole("treeitem", { name: "note", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("JSON studio: shows where invalid JSON breaks", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/json-studio");
  await page.getByLabel("Or paste JSON").fill('{"a": 1,}');
  await page.getByRole("button", { name: "Use pasted text" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "valid JSON" })).toContainText("Line 1, column 9: Remove the comma before }");
  expect(errors).toEqual([]);
});

test("JSON to TypeScript: names, optional keys and options", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/json-to-typescript");
  await page.getByRole("button", { name: "Try a sample" }).click();
  const out = page.getByLabel("TypeScript types");
  await expect(out).toContainText("export interface Root {");
  await expect(out).toContainText("items: Item[];");
  await expect(out).toContainText("gift?: boolean;");
  await expect(out).toContainText("coupon: null;");
  await page.getByLabel("Name", { exact: true }).fill("order");
  await page.getByRole("button", { name: "type", exact: true }).click();
  await page.getByLabel("Add export").click();
  await expect(out).toContainText("type Order = {");
  await expect(out).not.toContainText("export");
  await page.getByRole("textbox", { name: "Your JSON" }).fill("[1, 2,]");
  await expect(page.getByRole("alert").filter({ hasText: "Line 1" })).toContainText("Remove the comma before ]");
  expect(errors).toEqual([]);
});

test("A 200,000-row CSV opens, previews and converts", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const big = Buffer.from("id,name,score\n" + Array.from({ length: 200_000 }, (_, i) => `${i + 1},Person ${i + 1},${i % 100}`).join("\n"));
  await page.goto("/csv-studio");
  await page.locator('input[type="file"]').setInputFiles({ name: "big.csv", mimeType: "text/csv", buffer: big });
  await expect(page.getByRole("region", { name: "Your data" })).toContainText("200,000 rows · 3 columns");
  await expect(page.getByText("Showing the first 200 of 200,000 rows.")).toBeVisible();
  await page.getByRole("region", { name: "Table" }).getByRole("button", { name: "score" }).click();
  await expect(page.getByRole("region", { name: "Table" }).getByRole("row").nth(1)).toContainText("0");

  await page.goto("/csv-to-json");
  await page.locator('input[type="file"]').setInputFiles({ name: "big.csv", mimeType: "text/csv", buffer: big });
  await expect(page.getByText(/The preview shows the start\. The download has all/)).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download JSON" }).click()]);
  expect(JSON.parse(readFileSync(await download.path(), "utf8"))).toHaveLength(200_000);
  expect(errors).toEqual([]);
});
