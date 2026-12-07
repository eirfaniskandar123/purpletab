import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pick, watchErrors } from "./helpers";

const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: new RegExp(`${name}$`) }).click();
const chip = (page: Page, id: string) => page.locator(`[id="chip-${id}"]`);
const preview = (page: Page) => page.frameLocator('iframe[title="Theme preview"]');

test("the theme dropdown: search, keyboard, and Esc gives focus back", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/theme-builder");
  await page.getByLabel("Theme name").fill("Ocean shop");
  await page.waitForTimeout(500); // saved a moment after the last change
  await pick(page, "Your themes", "New theme");
  const trigger = page.getByRole("combobox", { name: "Your themes", exact: true });
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  const search = page.getByRole("combobox", { name: "Find a theme" });
  await expect(search).toBeFocused();
  await search.fill("ocean");
  // One theme, plus "New theme" at the bottom.
  await expect(page.getByRole("listbox", { name: "Your themes" }).getByRole("option")).toHaveText([/^Ocean shop/, "New theme"]);
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Theme name")).toHaveValue("Ocean shop");
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.getByRole("combobox", { name: "Find a theme" }).fill("nothing like this");
  await expect(page.getByText("No theme with that name")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

test("the colour picker: typing, swatches, the hue bar and Esc", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/theme-builder");
  await step(page, "Colour");
  await chip(page, "primary").click();
  const code = page.getByLabel("Primary colour code");
  await page.getByRole("button", { name: "Primary colour", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Primary colour" });
  await expect(picker).toBeVisible();
  await expect(picker.getByRole("slider", { name: "Shade" })).toBeFocused();

  await picker.getByLabel("Hex code").fill("#0f766e");
  await expect(code).toHaveValue("#0f766e");
  const save = preview(page).getByRole("button", { name: "Save order" });
  await expect.poll(() => save.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(15, 118, 110)");

  await picker.getByRole("button", { name: "RGB" }).click();
  await expect(picker.getByLabel("Red", { exact: true })).toHaveValue("15");
  await picker.getByLabel("Blue", { exact: true }).fill("200");
  await expect(code).toHaveValue("#0f76c8");

  // One of the theme's own colours.
  const danger = picker.getByRole("button", { name: /^danger #[0-9a-f]{6}$/i });
  const dangerHex = (await danger.getAttribute("title"))!.split(" ")[1];
  await danger.click();
  await expect(code).toHaveValue(dangerHex);
  // The colour just picked is now in "Recently used".
  await expect(picker.getByText("Recently used")).toBeVisible();

  const hue = picker.getByRole("slider", { name: "Hue" });
  const before = Number(await hue.getAttribute("aria-valuenow"));
  await hue.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(hue).toHaveAttribute("aria-valuenow", String(Math.round((before + 10) % 360)));
  await expect(code).not.toHaveValue(dangerHex);

  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Primary colour", exact: true })).toBeFocused();
  // Escape closed the picker only; the details stay open.
  await expect(chip(page, "primary")).toHaveAttribute("aria-expanded", "true");
  expect(errors).toEqual([]);
});

test("your own colours: add, name, colour, and they reach ui.css and the library", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/theme-builder");
  await page.getByLabel("Theme name").fill("Own colours");
  await step(page, "Colour");
  await page.getByRole("button", { name: "Add new colour" }).click();
  const name = page.getByLabel("Name of this colour");
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("colour-1");

  // A name the theme already uses is refused, with the reason.
  await name.fill("primary");
  await expect(page.locator("#extra-colour-problem")).toContainText("“primary” is already used by the theme.");
  await name.fill("accent");
  await expect(page.locator("#extra-colour-problem")).toHaveCount(0);
  await page.getByLabel("accent colour code").fill("#db2777");

  // It gets its own shades and a readability check.
  await expect(page.locator('[title^="accent-700"]')).toBeVisible();
  await expect(page.getByRole("list", { name: "Can people read it?" })).toContainText("text on this colour");
  await expect(chip(page, "x:0")).toContainText("accent");

  await page.waitForTimeout(500); // saved a moment after the last change
  await step(page, "Export");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download ui\.css\s*·/ }).click()]);
  const css = readFileSync((await download.path())!, "utf8");
  expect(css).toContain('"extraColors":[{"name":"accent","hex":"#db2777"}]');
  expect(css).toContain("--ui-accent: #db2777;");
  expect(css).toContain(".ui-btn-accent,");

  // The library's Playground offers it while this theme is showing.
  await page.getByRole("link", { name: /Open the components/ }).click();
  await page.goto("/components/button");
  await expect(page.getByLabel("Theme for the examples")).toHaveText("Own colours");
  await pick(page, "Colour", "accent");
  await expect(page.locator("#playground pre code")).toContainText("ui-btn-accent");
  const btn = page.frameLocator('iframe[title="Playground preview"]').locator(".ui-btn");
  await expect.poll(() => btn.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(219, 39, 119)");

  // Removing it takes it out again.
  await page.goto("/theme-builder");
  await step(page, "Colour");
  await chip(page, "x:0").click();
  await page.getByRole("button", { name: "Remove this colour" }).click();
  await expect(chip(page, "x:0")).toHaveCount(0);
  expect(errors).toEqual([]);
});
