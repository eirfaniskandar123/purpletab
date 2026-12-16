import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("Creator: its own navbar item and page, and tools listed there keep their own section", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors = watchErrors(page);
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Sections" });
  await bar.getByRole("link", { name: "Creator", exact: true }).hover();
  const preview = page.getByRole("region", { name: "Section preview" });
  await expect(preview.getByText("Creator tools", { exact: true })).toBeVisible();
  await bar.getByRole("link", { name: "Creator", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Creator tools" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Links/ })).toBeVisible();
  await expect(page.getByText("Can you shorten my links?")).toBeVisible();
  // The QR code generator is listed in Creator, but its breadcrumb and sidebar stay in Text & code.
  await page.getByRole("main").getByRole("link", { name: /^QR code generator/ }).first().click();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Text & code tools");
  await expect(page.getByRole("link", { name: "WhatsApp chat" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Link cleaner: removes tracking, keeps the rest, and opens redirects", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/link-cleaner");
  await page.locator("#lc-in").fill("Read https://example.com/guide?utm_source=news&id=42 and https://www.youtube.com/watch?v=abc&si=xyz&t=30.\nhttps://www.google.com/url?q=https://example.net/a?gclid=1&sa=D");
  const out = page.locator("#lc-out");
  await expect(out).toHaveValue("Read https://example.com/guide?id=42 and https://www.youtube.com/watch?v=abc&t=30.\nhttps://example.net/a");
  await expect(page.getByText("3 of 3 links cleaned · 4 parts removed")).toBeVisible();
  await page.getByRole("switch", { name: "Remove everything after ?" }).click();
  await expect(out).toHaveValue("Read https://example.com/guide and https://www.youtube.com/watch.\nhttps://example.net/a");
  expect(errors).toEqual([]);
});

test("UTM link builder: builds the link, and Make a QR code carries it over", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/utm-builder");
  await page.locator("#utm-url").fill("example.com/sale#top");
  await page.getByRole("group", { name: "Common sources" }).getByRole("button", { name: "newsletter" }).click();
  await page.getByRole("group", { name: "Common mediums" }).getByRole("button", { name: "email" }).click();
  await page.locator("#utm-campaign").fill("Winter Sale");
  const link = "https://example.com/sale?utm_source=newsletter&utm_medium=email&utm_campaign=winter_sale#top";
  await expect(page.locator("#utm-out")).toHaveText(link);
  await page.getByRole("button", { name: "Dash -" }).click();
  await expect(page.locator("#utm-out")).toContainText("utm_campaign=winter-sale");
  await page.getByRole("button", { name: "Make a QR code" }).click();
  await expect(page).toHaveURL(/\/qr-code-generator$/);
  await expect(page.getByRole("textbox", { name: "Link or text" })).toHaveValue(link.replace("winter_sale", "winter-sale"));
  expect(errors).toEqual([]);
});

test("WhatsApp and email links: numbers tidied, mailto and HTML made", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/whatsapp-link");
  await page.getByRole("combobox", { name: "Country code" }).click();
  await page.getByRole("combobox", { name: "Search countries" }).fill("United Kingdom");
  await page.keyboard.press("Enter");
  await page.locator("#wa-phone").fill("07700 900-123");
  await page.locator("#wa-msg").fill("Hi there");
  await expect(page.locator("#wa-out")).toHaveText("https://wa.me/447700900123?text=Hi%20there");
  await page.locator("#wa-phone").fill("+60 12 345 6789");
  await expect(page.locator("#wa-out")).toHaveText("https://wa.me/60123456789?text=Hi%20there");

  await page.goto("/email-sms-link");
  await page.locator("#es-to").fill("hello@example.com");
  await page.locator("#es-subject").fill("Order & refund");
  await expect(page.locator("#es-out")).toHaveText("mailto:hello@example.com?subject=Order%20%26%20refund");
  await page.getByRole("button", { name: "HTML" }).click();
  await expect(page.locator("#es-out")).toHaveText('<a href="mailto:hello@example.com?subject=Order%20%26%20refund">Email us</a>');
  await page.getByRole("button", { name: "Text message" }).click();
  await page.locator("#es-phone").fill("+44 7700 900123");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await expect(page.locator("#es-out")).toHaveText("sms:+447700900123");
  expect(errors).toEqual([]);
});

test("Calendar event maker: our date and time pickers, and a valid .ics file", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/calendar-event");
  await page.locator("#ce-title").fill("Open studio");
  const start = page.locator("#ce-start");
  await expect(start).not.toHaveAttribute("data-value", "");
  await start.click();
  const cal = page.getByRole("dialog", { name: "Start date" });
  await cal.getByRole("button", { name: "Next month" }).click();
  await cal.getByRole("gridcell").getByRole("button", { name: /\b14\b/ }).first().click();
  await expect(cal).toBeHidden();
  const picked = await start.getAttribute("data-value");
  expect(picked).toMatch(/^\d{4}-\d{2}-14$/);
  await expect(page.locator("#ce-end")).toHaveAttribute("data-value", picked!);
  // Keyboard: one day on, then pick.
  await start.click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(start).toHaveAttribute("data-value", picked!.replace(/14$/, "15"));

  await page.locator("#ce-start-time").click();
  const time = page.getByRole("dialog", { name: "Start time" });
  await time.getByRole("listbox", { name: "Hour" }).getByRole("option", { name: /^(18|6)$/ }).click();
  if (await time.getByRole("listbox", { name: "AM or PM" }).isVisible()) await time.getByRole("option", { name: "PM" }).click();
  await time.getByRole("listbox", { name: "Minute" }).getByRole("option", { name: "30" }).click();
  await time.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("#ce-start-time")).toHaveAttribute("data-value", "18:30");

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .ics file" }).click()]);
  expect(dl.suggestedFilename()).toBe("open-studio.ics");
  const ics = readFileSync(await dl.path(), "utf8");
  expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(ics).toContain("SUMMARY:Open studio");
  expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
  expect(ics).toContain("TRIGGER:-PT60M");
  expect(errors).toEqual([]);
});

test("Link extractor and Fancy text", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/link-extractor");
  await page.locator("#lx-in").fill('<a href="https://example.com/a?x=1&amp;y=2">A</a> https://example.com/a?x=1&y=2 https://shop.example.org/7?fbclid=1');
  const list = page.getByRole("list", { name: "Links" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("1 duplicate removed")).toBeVisible();
  await page.getByRole("switch", { name: "Clean tracking too" }).click();
  await expect(list).toContainText("https://shop.example.org/7");
  await expect(list).not.toContainText("fbclid");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: ".csv" }).click()]);
  expect(readFileSync(await dl.path(), "utf8").split("\r\n")[1]).toBe("https://example.com/a?x=1&y=2,example.com,2");

  await page.goto("/fancy-text");
  await page.locator("#ft-in").fill("Hi 1");
  await expect(page.getByRole("listitem").filter({ hasText: "Bold ·" }).first()).toContainText(String.fromCodePoint(0x1d407, 0x1d422, 0x20, 0x1d7cf));
  await expect(page.getByRole("button", { name: "Copy Bold", exact: true })).toBeEnabled();
  expect(errors).toEqual([]);
});
