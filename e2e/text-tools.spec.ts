import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("Word counter: counts as you type", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/word-counter");
  await page.getByRole("textbox", { name: "Your text" }).fill("Don't panic. It's a well-known fact!\n\nThe fact is simple, fact.");
  const counts = page.getByRole("complementary", { name: "Counts" });
  await expect(counts.getByText("Words", { exact: true }).locator("..")).toContainText("11");
  await expect(counts.getByText("Sentences", { exact: true }).locator("..")).toContainText("3");
  await expect(counts.getByText("Paragraphs", { exact: true }).locator("..")).toContainText("2");
  await expect(counts.getByRole("listitem").first()).toContainText("fact");
  expect(errors).toEqual([]);
});

test("Case converter: code names and titles", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/case-converter");
  await page.getByRole("textbox", { name: "Your text" }).fill("XMLHttpRequest\nthe lord of the rings");
  await page.getByRole("button", { name: "kebab-case" }).click();
  await expect(page.locator("#case-out")).toHaveValue("xml-http-request\nthe-lord-of-the-rings");
  await page.getByRole("button", { name: "Title Case" }).click();
  await expect(page.locator("#case-out")).toHaveValue("XMLHttpRequest\nThe Lord of the Rings");
  expect(errors).toEqual([]);
});

test("Password generator: length, kinds and a new password", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/password-generator");
  const out = page.getByLabel("Your password");
  await expect(out).toHaveText(/^.{20}$/);
  await page.getByLabel("Symbols").click();
  await page.getByLabel("Upper case").click();
  const slider = page.getByRole("slider", { name: "Length" });
  await slider.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(out).toHaveText(/^[a-z0-9]{24}$/);
  const first = await out.textContent();
  await page.getByRole("button", { name: "New password" }).click();
  await expect(out).not.toHaveText(first!);
  await expect(page.getByText("Very strong").or(page.getByText("Strong", { exact: true }))).toBeVisible();
  expect(errors).toEqual([]);
});

test("JSON formatter: keeps numbers, points at mistakes, downloads", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/json-formatter");
  await page.getByRole("textbox", { name: "Your JSON" }).fill('{"b":12345678901234567890,"a":1.0}');
  await page.getByLabel("Sort keys A to Z").click();
  await expect(page.getByLabel("Formatted JSON")).toHaveText('{\n  "a": 1.0,\n  "b": 12345678901234567890\n}');
  await page.getByRole("button", { name: "One line" }).click();
  await expect(page.getByLabel("Formatted JSON")).toHaveText('{"a":1.0,"b":12345678901234567890}');
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: ".json" }).click()]);
  expect(readFileSync(await dl.path(), "utf8")).toBe('{"a":1.0,"b":12345678901234567890}');
  await page.getByRole("textbox", { name: "Your JSON" }).fill('{\n  "a": 1,\n}');
  await expect(page.getByRole("alert").filter({ hasText: "Line" })).toContainText("Line 3, column 1: Remove the comma before }");
  expect(errors).toEqual([]);
});

test("Text & code section: has its own page and sits under More", async ({ page }) => {
  await page.goto("/text-tools");
  await expect(page.getByRole("heading", { level: 1, name: "Text & code tools" })).toBeVisible();
  const side = page.getByRole("complementary", { name: "Text & code tools" });
  await side.locator("summary", { hasText: "Developer" }).click();
  await side.getByRole("link", { name: "JSON formatter" }).click();
  await expect(page).toHaveURL(/\/json-formatter$/);
});

test("QR code generator: Wi-Fi code, colour warning, PNG and SVG", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/qr-code-generator");
  await expect(page.getByRole("img", { name: "QR code for https://example.com" })).toBeVisible();
  await page.getByRole("button", { name: "Wi-Fi" }).click();
  await page.getByLabel("Network name").fill("Home");
  await page.getByLabel("Password").fill("secret");
  await expect(page.getByRole("img", { name: "QR code to join the Wi-Fi network Home" })).toBeVisible();

  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download SVG" }).click()]);
  expect(svg.suggestedFilename()).toBe("wifi-qr-code.svg");
  const text = readFileSync(await svg.path(), "utf8");
  const n = Number(text.match(/viewBox="0 0 (\d+) \1"/)![1]);
  expect(n).toBeGreaterThanOrEqual(29); // 21 modules plus the 4-module quiet zone on each side

  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  const bytes = readFileSync(await png.path());
  const width = bytes.readUInt32BE(16);
  expect(width % n).toBe(0); // whole pixels per module
  expect(Math.abs(width - 1024)).toBeLessThanOrEqual(n);

  await page.getByLabel("Code colour code").fill("#dddddd");
  await page.getByLabel("Code colour code").press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "too close" })).toBeVisible();
  expect(errors).toEqual([]);
});
