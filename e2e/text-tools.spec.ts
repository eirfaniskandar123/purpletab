import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("Word counter: counts as you type", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/word-counter");
  await page.getByRole("textbox", { name: "Your text" }).fill("Don't panic. It's a well-known fact!\n\nThe fact is simple, fact.");
  const counts = page.getByRole("complementary", { name: "Counts" }).locator("dl").first();
  await expect(counts.getByText("Words", { exact: true }).locator("..")).toContainText("11");
  await expect(counts.getByText("Sentences", { exact: true }).locator("..")).toContainText("3");
  await expect(counts.getByText("Paragraphs", { exact: true }).locator("..")).toContainText("2");
  await expect(page.getByRole("complementary", { name: "Counts" }).getByRole("listitem").first()).toContainText("fact");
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
  await page.getByRole("switch", { name: /^Symbols/ }).click();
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

test("Word counter: a word limit counts down, and readability scores English", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/word-counter");
  const box = page.getByRole("textbox", { name: "Your text" });
  await box.fill("one two three four five six seven");
  await page.getByLabel("Limit", { exact: true }).fill("5");
  await expect(page.getByText("2 words over the limit")).toBeVisible();
  await page.getByRole("button", { name: "Characters" }).click();
  await expect(page.getByText("28 characters over the limit")).toBeVisible();
  await expect(page.getByText(/Write a few English sentences/)).toBeVisible();
  await box.fill("The cat sat on the mat. It was a warm day. The sun was out. We had tea and cake. Then we went home to bed.");
  const read = page.getByRole("region", { name: "Readability" });
  await expect(read.getByText(/^(Very easy|Easy)$/)).toBeVisible();
  await expect(read).toContainText("Reading ease");
  expect(errors).toEqual([]);
});

test("Text cleaner: tidies pasted text, and joins lines broken by a PDF", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/text-cleaner");
  const zwsp = String.fromCharCode(0x200b);
  await page.getByRole("textbox", { name: "Your text" }).fill(`  Hello   world${zwsp}  \n\n\n\nThe quick brown\nfox jumps.`);
  const out = page.locator("#clean-out");
  await expect(out).toHaveValue("Hello world\n\nThe quick brown\nfox jumps.");
  await expect(page.getByText(/characters removed/)).toBeVisible();
  await page.getByRole("switch", { name: "Join broken lines" }).click();
  await expect(out).toHaveValue("Hello world\n\nThe quick brown fox jumps.");
  await page.getByRole("group", { name: "Blank lines" }).getByRole("button", { name: "Remove" }).click();
  await expect(out).toHaveValue("Hello world\nThe quick brown fox jumps.");
  expect(errors).toEqual([]);
});

test("Encode & decode: URL and Base64 both ways, with a clear message for bad input", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/encode-decode");
  const input = page.locator("#enc-in");
  const out = page.locator("#enc-out");
  await input.fill("a b&c=ü");
  await expect(out).toHaveValue("a%20b%26c%3D%C3%BC");
  // Swap puts the result in the input and decodes it.
  await page.getByRole("button", { name: "Swap: use the result as the input" }).click();
  await expect(page.getByRole("group", { name: "Encode or decode" }).getByRole("button", { name: "Decode" })).toHaveAttribute("aria-pressed", "true");
  await expect(out).toHaveValue("a b&c=ü");
  await page.getByRole("group", { name: "Format" }).getByRole("button", { name: "Base64" }).click();
  await input.fill("SGkgw7w");
  await expect(out).toHaveValue("Hi ü");
  await input.fill("not base64!");
  await expect(page.getByText(/This isn't Base64/)).toBeVisible();
  await expect(out).toHaveValue("");
  expect(errors).toEqual([]);
});
