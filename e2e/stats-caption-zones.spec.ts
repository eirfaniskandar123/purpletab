import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("Statistics calculator: one set, a CSV column, and comparing two sets", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/statistics-calculator");
  const result = page.getByRole("complementary", { name: "Result" });
  await page.getByRole("textbox", { name: "Your numbers" }).fill("1 2 3 4 5 6 7 8 9 10 n/a");
  await expect(page.getByText("10 numbers. Skipped 1 that isn't a number: n/a")).toBeVisible();
  await expect(result).toContainText("Average5.50");
  await expect(result).toContainText("Half of your numbers sit between 3.25 and 7.75.");
  await expect(page.getByRole("img", { name: /^Histogram of 10 numbers/ })).toBeVisible();
  await page.getByRole("button", { name: "Everyone" }).click();
  await expect(result).toContainText("Spread2.87");

  // A CSV: number columns become choices.
  await page.locator('input[type="file"]').setInputFiles({ name: "scores.csv", mimeType: "text/csv", buffer: Buffer.from("name,before,after\nAna,10,11\nBo,12,14\nCy,14,17\n") });
  await expect(page.getByRole("group", { name: "Column" }).getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("textbox", { name: "Your numbers" })).toHaveValue("10\n12\n14");

  // Compare the two columns as the same people, twice.
  await page.getByRole("button", { name: "Compare two sets" }).click();
  await page.getByRole("button", { name: "Same people, twice" }).click();
  await expect(result).toContainText("After averages 2.00 higher than before, pair by pair.");
  await expect(result).toContainText("p value0.074");
  const [dl] = await Promise.all([page.waitForEvent("download"), result.getByRole("button", { name: "CSV" }).click()]);
  const csv = readFileSync(await dl.path(), "utf8");
  expect(csv).toContain("p value,0.074,two-sided");
  expect(errors).toEqual([]);
});

test("Caption helper: counts per app, tidies hashtags, undo, and one app at a time", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/caption-helper");
  const box = page.getByRole("textbox", { name: "Caption" });
  await box.fill("Hi 👋 see https://example.com/some/long/path\n\n#a #b #A #c #d #e #f");
  const fits = page.getByRole("complementary", { name: "Fits on" });
  await expect(fits.getByRole("button", { name: /^X\s*\d/ })).toContainText("/ 280");
  await expect(fits.getByRole("button", { name: /^Instagram/ })).toContainText("7 hashtags: Instagram takes 5.");
  await page.getByRole("button", { name: "Remove repeats" }).click();
  await expect(box).toHaveValue("Hi 👋 see https://example.com/some/long/path\n\n#a #b #c #d #e #f");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box).toHaveValue(/#A/);
  await page.getByRole("button", { name: "Remove all" }).click();
  await expect(box).toHaveValue("Hi 👋 see https://example.com/some/long/path");
  await expect(fits).toContainText("Fits on every app.");

  // Pick one app from the list: only its row shows, and the preview follows.
  await fits.getByRole("combobox", { name: "Show" }).click();
  await page.getByRole("option", { name: "Threads" }).click();
  await expect(fits.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "How it looks on Threads" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Safe zones: presets, edges, a picture of your own and the guide PNG", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/safe-zones");
  await expect(page.getByText("1080 × 1920 · safe area 900 × 1400")).toBeVisible();
  await page.getByRole("button", { name: "TikTok" }).click();
  await expect(page.getByText("safe area 900 × 1492")).toBeVisible();
  await page.getByRole("button", { name: "Top bigger" }).click();
  await expect(page.getByLabel("Top", { exact: true })).toHaveValue("118");
  await expect(page.getByText("safe area 900 × 1482")).toBeVisible();
  await page.getByRole("button", { name: "Back to the TikTok sizes" }).click();
  await page.getByRole("button", { name: "Feed post 4:5" }).click();
  await expect(page.getByText("1080 × 1350 · the grid shows 1012 × 1350")).toBeVisible();

  // A square picture: the app crops it to fill the screen.
  await page.getByRole("button", { name: "Stories" }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[type="file"]').setInputFiles({ name: "square.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Your picture is 1 × 1, not 9:16.")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download guide" }).click()]);
  expect(dl.suggestedFilename()).toBe("safe-zones-stories.png");
  expect(readFileSync(await dl.path()).subarray(1, 4).toString()).toBe("PNG");
  expect(errors).toEqual([]);
});

test("Research has its own page now, with three tools", async ({ page }) => {
  await page.goto("/research-tools");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Research");
  const main = page.getByRole("main");
  for (const name of ["Statistics calculator", "Sample size calculator", "Random groups"]) await expect(main.getByRole("link", { name: new RegExp(`^${name}`) }).first()).toBeVisible();
});
