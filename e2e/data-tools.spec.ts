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

test("Data tools section page lists the CSV tools", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/data-tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Data tools");
  for (const name of ["CSV studio", "CSV to JSON", "CSV to SQL"]) await expect(page.getByRole("link", { name: new RegExp(`^${name}`) }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
