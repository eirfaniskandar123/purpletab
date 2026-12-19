import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { png, watchErrors } from "./helpers";

test("Flowchart maker: draws from text, adds a step by clicking, keeps the chart", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/flowchart-maker");
  const text = page.locator("#fl-src");
  await text.fill("flowchart TD\n  a[Start here] --> b{Ready?}\n  b -- Yes --> c([Done])");
  const chart = page.locator("[data-box]");
  await expect(chart).toHaveCount(3);
  await chart.first().click();
  await page.getByRole("button", { name: "Step after" }).click();
  await expect(chart).toHaveCount(4);
  await page.reload();
  await expect(page.locator("[data-box]")).toHaveCount(4);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
  expect(errors).toEqual([]);
});

test("Annotate screenshot: marks the sample and saves it at full size", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/annotate-screenshot");
  await page.getByRole("button", { name: "Try a sample screenshot" }).click();
  await expect(page.getByRole("textbox", { name: "Note 1" })).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  const bytes = readFileSync((await dl.path())!);
  // PNG width and height sit at bytes 16 to 24.
  expect(bytes.readUInt32BE(16)).toBe(1440);
  expect(errors).toEqual([]);
});

test("Docs builder: writes, numbers a screenshot in the page, keeps it after a reload, and downloads every kind", async ({ page }) => {
  test.slow(); // It makes every kind of file, which takes a while when the computer is busy.
  const errors = watchErrors(page);
  await page.goto("/docs-builder");
  await expect(page.getByLabel("Document name")).toHaveValue("Upload flow review");

  await page.getByRole("button", { name: "My documents" }).click();
  await page.getByRole("menuitem", { name: /^Blank/ }).click();
  await expect(page.getByLabel("Document name")).toBeFocused();
  await page.keyboard.type("Test report");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Start");
  await page.keyboard.press("Enter");
  await page.keyboard.type("First words");
  await page.keyboard.press("Enter");
  await page.keyboard.type("# Findings");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/scr");
  await expect(page.getByRole("menuitem", { name: /^Screenshot/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await page.locator('input[type=file][accept^="image"]').first().setInputFiles(png("shot.png", 800, 500));
  // The picture is drawn on where it is, with the Number tool in hand.
  const picture = page.locator("figure canvas + svg");
  await expect(page.getByRole("group", { name: "Change" }).getByRole("button", { name: "Number" })).toHaveAttribute("aria-pressed", "true");
  await picture.click({ position: { x: 100, y: 100 } });
  await expect(page.getByLabel("Note 1")).toBeFocused();
  await page.keyboard.type("This button is hard to find");
  await expect(page.getByRole("navigation", { name: "Pages and contents" }).first()).toContainText("Findings");
  await expect(page.getByText("Saved in this browser")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Document name")).toHaveValue("Test report");
  await expect(page.locator('[data-edit="title"]')).toHaveText("Start");
  await expect(page.locator("figure [data-mark]")).toHaveCount(1);
  await expect(page.getByLabel("Note 1")).toHaveValue("This button is hard to find");

  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await expect(page.getByText(/sheets of A4/)).toBeVisible({ timeout: 60000 });

  for (const [name, ext] of [
    ["PDF", "pdf"],
    ["Word", "docx"],
    ["Web page", "html"],
    ["Markdown", "zip"],
  ]) {
    await page.getByRole("button", { name: "Download" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click()]);
    expect(dl.suggestedFilename()).toBe(`test-report.${ext}`);
  }

  await page.getByRole("button", { name: "My documents" }).click();
  const [saved] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /Save a copy/ }).click()]);
  expect(saved.suggestedFilename()).toBe("test-report.localtab-doc");
  await page.locator('input[type=file][accept*="localtab-doc"]').setInputFiles((await saved.path())!);
  await expect(page.getByText(/Opened “Test report”/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("Docs builder: changes a flowchart by clicking, and undoes it", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/docs-builder");
  await page.getByRole("navigation", { name: "Pages and contents" }).first().getByRole("button", { name: /Sign-in flow/ }).first().click();
  const boxes = page.locator("figure [data-box]");
  await expect(boxes).toHaveCount(7);
  await page.locator('[data-box="login"]').click();
  await page.keyboard.type("Log in here");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Check the code");
  await page.keyboard.press("Escape");
  await expect(boxes).toHaveCount(8);
  await expect(page.locator("figure")).toContainText("Check the code");
  await page.getByRole("button", { name: "As text" }).click();
  await expect(page.getByLabel("Flowchart as text")).toHaveValue(/login --> s8\[Check the code\]\n {2}s8 --> check/);
  // Two steps, or a few more when a slow computer pauses in the middle of the typing.
  await expect(async () => {
    await page.keyboard.press("Control+z");
    await expect(boxes).toHaveCount(7, { timeout: 300 });
  }).toPass({ timeout: 10_000 });
  await expect(page.locator("figure")).toContainText("Log in here");

  // Full screen fills the window, and Esc leaves it.
  await page.getByRole("button", { name: "Full screen" }).click();
  const card = await page.getByLabel("Document name").evaluate((e) => e.closest(".fixed")!.getBoundingClientRect().toJSON() as DOMRect);
  expect(card.top).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Full screen" })).toBeVisible();
  expect(errors).toEqual([]);
});
