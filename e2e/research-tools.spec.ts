import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("Random groups: splits names evenly, shuffles again, and downloads a CSV", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/random-groups");
  const names = Array.from({ length: 10 }, (_, i) => `Person ${i + 1}`);
  await page.getByRole("textbox", { name: "Names" }).fill(names.join("\n"));
  await page.getByRole("button", { name: "People per group" }).click();
  await page.getByLabel("At most in each group").fill("3");
  await expect(page.getByText("10 names into 4 groups of 2 or 3.")).toBeVisible();
  await page.getByRole("button", { name: "Make groups" }).click();
  const groups = page.getByRole("listitem", { name: /^Group \d$/ });
  await expect(groups).toHaveCount(4);
  const sizes = await groups.evaluateAll((els) => els.map((el) => el.querySelectorAll("ul li").length).sort());
  expect(sizes).toEqual([2, 2, 3, 3]);
  await page.getByRole("button", { name: "Shuffle again" }).click();
  await expect(groups).toHaveCount(4);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV" }).click()]);
  const rows = readFileSync(await dl.path(), "utf8").trim().split(/\r\n/);
  expect(rows[0]).toBe("Group,Name");
  expect(rows.slice(1).map((r) => r.split(",")[1]).sort()).toEqual(names.slice().sort());
  expect(errors).toEqual([]);
});

test("Sample size calculator: the usual survey numbers, and an A/B test", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/sample-size-calculator");
  const result = page.getByRole("complementary", { name: "Result" });
  await expect(result).toContainText("385");
  await page.getByLabel("Population size").fill("1000");
  await expect(result).toContainText("278");
  const rate = page.getByRole("slider", { name: "Response rate" });
  await rate.focus();
  for (let i = 0; i < 15; i++) await rate.press("ArrowLeft"); // 100% → 25%
  await expect(result).toContainText("Ask 1,000 people");
  await page.getByRole("button", { name: "Compare two groups" }).click();
  await expect(result).toContainText("3,841");
  await expect(result).toContainText("7,682 in all");
  expect(errors).toEqual([]);
});

test("Research: sits under More until it has its own page, with a sidebar on its tools", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/tools");
  const bar = page.getByRole("navigation").first();
  await bar.getByRole("button", { name: "More" }).hover();
  const preview = page.getByRole("region", { name: "Section preview" });
  await expect(preview.getByText("Research", { exact: true })).toBeVisible();
  await page.goto("/sample-size-calculator");
  const side = page.getByRole("complementary", { name: "Research tools" });
  await expect(side.getByRole("link", { name: "Random groups" })).toBeVisible();
});
