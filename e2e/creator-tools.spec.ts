import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("Creator: its own navbar item and page, and tools listed there keep their own section", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors = watchErrors(page);
  await page.goto("/tools");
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

test("Calendar event maker: one date field for one day or several, typed times, and a valid .ics file", async ({ page }) => {
  const errors = watchErrors(page);
  // The tool starts at the next full hour, so after 10 pm the first event already runs past midnight.
  await page.clock.setFixedTime(new Date(2026, 11, 18, 10, 0));
  await page.goto("/calendar-event");
  await page.locator("#ce-title").fill("Open studio");
  const dates = page.locator("#ce-date");
  await expect(dates).not.toHaveAttribute("data-start", "");

  // One click is a one-day event; Done keeps it.
  await dates.click();
  let cal = page.getByRole("dialog", { name: "Date" });
  await cal.getByRole("button", { name: "Next month" }).click();
  await cal.getByRole("gridcell").getByRole("button", { name: /\b14\b/ }).first().click();
  await expect(cal.getByText("Pick the last day, or Done for one day.")).toBeVisible();
  await cal.getByRole("button", { name: "Done" }).click();
  const day = await dates.getAttribute("data-start");
  expect(day).toMatch(/^\d{4}-\d{2}-14$/);
  await expect(dates).toHaveAttribute("data-end", day!);
  await expect(page.getByText("Starts at", { exact: true })).toBeVisible();

  // Times are typed straight into the field.
  await page.locator('#ce-start-time [data-part="h"]').click();
  await page.keyboard.type("0630");
  await page.keyboard.press("p");
  await expect(page.locator("#ce-start-time")).toHaveAttribute("data-value", "18:30");
  await expect(page.locator("#ce-end-time")).toHaveAttribute("data-value", "19:30");

  // An end before the start runs past midnight, onto the next day, and back again.
  await page.locator('#ce-end-time [data-part="h"]').click();
  await page.keyboard.type("0100");
  await page.keyboard.press("a");
  await expect(page.locator("#ce-end-time")).toHaveAttribute("data-value", "01:00");
  await expect(dates).toHaveAttribute("data-end", day!.replace(/14$/, "15"));
  await expect(page.getByText(/It ends the next day/)).toBeVisible();
  await page.getByRole("group", { name: "Length" }).getByRole("button", { name: "1 h 30 min" }).click();
  await expect(page.locator("#ce-end-time")).toHaveAttribute("data-value", "20:00");
  await expect(dates).toHaveAttribute("data-end", day!);

  // The counters: + moves the hour, the mouse wheel the minutes, and scrolling doesn't close or reset them.
  await page.locator("#ce-start-time").getByRole("button", { name: /Open the counters/ }).click();
  const counters = page.getByRole("dialog", { name: "Start time" });
  await counters.getByRole("button", { name: "Hour up" }).click();
  await expect(page.locator("#ce-start-time")).toHaveAttribute("data-value", "19:30");
  await counters.getByRole("spinbutton", { name: "Minute" }).hover();
  await page.mouse.wheel(0, -100);
  await expect(page.locator("#ce-start-time")).toHaveAttribute("data-value", "19:35");
  await expect(counters).toBeVisible();
  await counters.getByRole("button", { name: "Done" }).click();
  await expect(counters).toBeHidden();

  // Two clicks make a range: the label and the times name their days.
  await dates.click();
  cal = page.getByRole("dialog", { name: "Date" });
  const cells = cal.getByRole("gridcell").getByRole("button");
  await cells.filter({ hasText: /^14$/ }).first().click();
  await cells.filter({ hasText: /^16$/ }).first().click();
  await expect(cal).toBeHidden();
  await expect(dates).toHaveAttribute("data-end", day!.replace(/14$/, "16"));
  await expect(page.getByText("Dates", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Ends .+ at$/)).toBeVisible();

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .ics file" }).click()]);
  expect(dl.suggestedFilename()).toBe("open-studio.ics");
  const ics = readFileSync(await dl.path(), "utf8");
  expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(ics).toContain("SUMMARY:Open studio");
  const start = ics.match(/DTSTART:(\d{8})T\d{6}Z/)![1];
  const end = ics.match(/DTEND:(\d{8})T\d{6}Z/)![1];
  expect(Number(end) - Number(start)).toBeGreaterThanOrEqual(2);
  expect(ics).toContain("TRIGGER:-PT60M");
  expect(errors).toEqual([]);
});

test("Calendar event maker: late in the evening, the first event runs to midnight and says so", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 22, 30));
  await page.goto("/calendar-event");
  const dates = page.locator("#ce-date");
  await expect(dates).toHaveAttribute("data-start", "2026-12-31");
  await expect(dates).toHaveAttribute("data-end", "2027-01-01");
  await expect(page.locator("#ce-start-time")).toHaveAttribute("data-value", "23:00");
  await expect(page.locator("#ce-end-time")).toHaveAttribute("data-value", "00:00");
  await expect(page.getByText(/It ends the next day/)).toBeVisible();

  // An earlier start brings it back to one day, with the same length.
  await page.locator('#ce-start-time [data-part="h"]').click();
  await page.keyboard.type("0630");
  await page.keyboard.press("p");
  await expect(page.locator("#ce-end-time")).toHaveAttribute("data-value", "19:30");
  await expect(dates).toHaveAttribute("data-end", "2026-12-31");
  await expect(page.getByText(/It ends the next day/)).toBeHidden();
});

test("Components: the date picker and time picker in ui.js", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto("/components/date-picker");
  await expect(page.getByRole("heading", { name: /Date picker/, level: 1 })).toBeVisible();
  const one = page.frameLocator('iframe[title="Preview of Date picker: Basic"]');
  const button = one.locator(".ui-date-button");
  await expect(button).toContainText("2026");
  await button.click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(one.locator("#due_date")).toHaveValue("2026-12-19");

  const range = page.frameLocator('iframe[title="Preview of Date picker: A range"]');
  await page.locator('iframe[title="Preview of Date picker: A range"]').scrollIntoViewIfNeeded();
  await range.locator(".ui-date-button").click();
  await range.locator('[data-day="2026-12-22"]').click();
  await range.locator('[data-day="2026-12-28"]').click();
  await expect(range.locator("#check_in")).toHaveValue("2026-12-22");
  await expect(range.locator("[name=check_out]")).toHaveValue("2026-12-28");
  await expect(range.locator(".ui-date-count")).toHaveText("7 days");

  await page.goto("/components/time-picker");
  const time = page.frameLocator('iframe[title="Preview of Time picker: Basic"]');
  await time.locator('.ui-time-field [data-part="h"]').click();
  // "05" "45" then P: 17:45 whether the visitor sees a 12 or 24-hour clock.
  await page.keyboard.type("0545");
  await page.keyboard.press("p");
  await expect(time.locator("#starts_at")).toHaveValue("17:45");
  await time.locator(".ui-time-toggle").click();
  await time.getByRole("button", { name: "Hour up" }).click();
  await expect(time.locator("#starts_at")).toHaveValue("18:45");
  await time.getByRole("button", { name: "Minute down" }).click();
  await expect(time.locator("#starts_at")).toHaveValue("18:40");
  await page.keyboard.press("Escape");
  await expect(time.locator(".ui-time-pop")).toBeHidden();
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
