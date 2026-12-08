import { expect, test } from "@playwright/test";

// The preview frames run no scripts, so the browser logs an error for anything that asks to.
// Recording is off here: the trace puts its own script into every frame, which logs the same message.
test.use({ trace: "off" });

test("loading the data table previews asks for nothing the sandbox blocks", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (m) => /Blocked (script|form)/.test(m.text()) && blocked.push(m.text()));
  await page.goto("/components/data-table");
  for (const name of ["Orders", "On a phone"]) {
    await page.getByRole("article", { name: `Data table: ${name}` }).scrollIntoViewIfNeeded();
    // Looked at from this page, without Playwright reaching into the frame.
    await page.waitForFunction((t) => !!document.querySelector<HTMLIFrameElement>(`iframe[title="${t}"]`)?.contentDocument?.querySelector("tbody tr"), `Preview of Data table: ${name}`, { timeout: 20_000 });
  }
  await page.waitForTimeout(500);
  expect(blocked).toEqual([]);
});
