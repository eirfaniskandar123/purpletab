import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test("Contrast checker: fails faint text, then fixes it", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/contrast-checker");
  const ratio = page.getByLabel("Contrast ratio");
  await expect(ratio).toHaveText("4.83 : 1");
  await page.getByLabel("Text colour code").fill("#999999");
  await page.getByLabel("Text colour code").press("Enter");
  await expect(ratio).toHaveText("2.84 : 1");
  const checks = page.getByRole("list", { name: "WCAG checks" });
  await expect(checks.getByRole("listitem").filter({ hasText: /^Normal text, AA ·/ })).toContainText("Fail");
  await page.getByRole("button", { name: /^Use #[0-9a-f]{6} for AA$/ }).click();
  const fixed = Number((await ratio.textContent())!.split(" ")[0]);
  expect(fixed).toBeGreaterThanOrEqual(4.5);
  expect(fixed).toBeLessThan(4.7);
  await expect(checks.getByRole("listitem").filter({ hasText: /^Normal text, AA ·/ })).toContainText("Pass");
  await page.getByRole("button", { name: "Swap" }).click();
  await expect(page.getByLabel("Background colour code")).not.toHaveValue("#ffffff");
  expect(errors).toEqual([]);
});

test("Gradient generator: kinds, stops and the smooth blend", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/gradient-generator");
  const css = page.getByLabel("Gradient CSS");
  await expect(css).toContainText("background: linear-gradient(135deg, #ff7a18 0%, #af002d 55%, #319197 100%);");
  await expect(css).toContainText("linear-gradient(in oklab 135deg,");
  await page.getByRole("button", { name: "Radial" }).click();
  await expect(css).toContainText("radial-gradient(circle in oklab,");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("slider", { name: "Colour 4 position" })).toBeVisible();
  await page.getByLabel("Smooth colour blend").click();
  await expect(css).not.toContainText("oklab");
  await page.getByRole("button", { name: "Ocean" }).click();
  await expect(css).toHaveText("background: radial-gradient(circle, #2193b0 0%, #6dd5ed 100%);");
  await expect(page.getByRole("button", { name: "Remove colour 1" })).toBeDisabled();
  expect(errors).toEqual([]);
});

test("Shadow generator: presets, layers and inset", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/shadow-generator");
  const css = page.getByLabel("Shadow CSS");
  await page.getByRole("button", { name: "Floating" }).click();
  await expect(css).toContainText("0 32px 64px -16px rgb(15 23 42 / 0.18);");
  await expect(page.getByRole("group", { name: "Layers" }).getByRole("button")).toHaveCount(3);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("group", { name: "Layers" }).getByRole("button")).toHaveCount(2);
  await page.getByLabel("Inside the box").click();
  await expect(css).toContainText("inset 0 12px 24px -6px");
  const shadow = await page.getByRole("img", { name: "Shadow preview" }).evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).toContain("inset");
  expect(errors).toEqual([]);
});
