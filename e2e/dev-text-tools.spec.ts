import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test("Text compare: sample counts, ignore switches, a file on each side, and folding", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/text-compare");
  const out = page.getByRole("region", { name: "Differences" });
  await expect(out).toContainText("1 added");
  await expect(out).toContainText("3 changed");
  await expect(out.locator("ins").first()).toBeVisible();

  // Files on each side: capitals ignored on request, and long same runs fold away.
  const same = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n");
  await page.locator('input[type="file"]').first().setInputFiles({ name: "old.txt", mimeType: "text/plain", buffer: Buffer.from(`Hello\n${same}`) });
  await page.locator('input[type="file"]').nth(1).setInputFiles({ name: "new.txt", mimeType: "text/plain", buffer: Buffer.from(`HELLO\n${same}\nthe end`) });
  await expect(page.getByText("old.txt")).toBeVisible();
  await expect(out).toContainText("1 added");
  await expect(out).toContainText("1 changed");
  await page.getByRole("switch", { name: "Ignore capitals" }).click();
  await expect(out).toContainText("0 changed");
  const fold = out.getByRole("button", { name: /more lines that are the same/ });
  await expect(fold).toBeVisible();
  await fold.click();
  await expect(out.getByRole("cell", { name: "line 20", exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "One column" }).click();
  await expect(out.getByLabel("Added")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("Regex tester: matches, groups, flags, replace, a broken pattern and a runaway one", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/regex-tester");
  await expect(page.getByText("3 matches")).toBeVisible();
  await expect(page.getByLabel("Replaced text", { exact: true })).toContainText("<ana@example.com>");

  await page.getByRole("button", { name: "Named groups" }).click();
  await page.getByRole("textbox", { name: "Test text" }).fill("Born 1990-04, moved 2024-11.");
  await expect(page.getByText("2 matches")).toBeVisible();
  const list = page.getByRole("region", { name: "Matches" });
  await expect(list).toContainText("year");
  await expect(list).toContainText("1990");
  await page.getByRole("button", { name: /Find all/ }).click();
  await expect(page.getByText("1 match", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "What it means" })).toContainText('start of a group named "year"');

  await page.getByRole("textbox", { name: "Pattern" }).fill("(abc");
  await expect(page.getByText(/^That pattern doesn't work/)).toBeVisible();

  // A pattern that would freeze the page is stopped.
  await page.getByRole("textbox", { name: "Pattern" }).fill("(a+)+$");
  await page.getByRole("textbox", { name: "Test text" }).fill(`${"a".repeat(40)}!`);
  await expect(page.getByText(/takes too long on this text/)).toBeVisible({ timeout: 10_000 });
  await page.getByRole("textbox", { name: "Pattern" }).fill("a+");
  await expect(page.getByText("1 match", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Regex tester: a slow start isn't blamed on the pattern", async ({ page }) => {
  // The worker answers 3 seconds late, longer than a pattern may run, like on a busy computer.
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.Worker = class extends Real {
      private late = new Promise((r) => setTimeout(r, 3000));
      postMessage(message: unknown) {
        void this.late.then(() => super.postMessage(message));
      }
    };
  });
  await page.goto("/regex-tester");
  await page.waitForTimeout(2200);
  await expect(page.getByText(/takes too long|couldn't load/)).toHaveCount(0);
  await expect(page.getByText("3 matches")).toBeVisible({ timeout: 15_000 });
});

test("JWT decoder: the sample, claims, signature check and a bad token", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/jwt-decoder");
  const claims = page.getByRole("region", { name: "Claims" });
  await expect(claims).toContainText("Valid, expires in 3 hours");
  await expect(claims).toContainText("Subject (who it's about)");
  await expect(claims).toContainText("user_8421");
  await page.getByRole("textbox", { name: "Check the signature" }).fill("wrong");
  await expect(page.getByText(/Signature doesn't match/)).toBeVisible();
  await page.getByRole("textbox", { name: "Check the signature" }).fill("localtab-demo");
  await expect(page.getByText(/Signature checks out/)).toBeVisible();
  await page.getByRole("textbox", { name: "Token", exact: true }).fill("not.a");
  await expect(page.getByText(/^Not a JWT: it needs 3 parts/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("UUID & hash: v7 ids, formats, and a hash check", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/uuid-hash-generator");
  const list = page.getByRole("list", { name: "Your UUIDs" });
  await expect(list.getByRole("listitem")).toHaveCount(5);
  await page.getByRole("button", { name: "v7 sorts by time" }).click();
  await expect(list.getByRole("listitem").first()).toContainText(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
  await page.getByRole("switch", { name: "Hyphens" }).click();
  await page.getByRole("switch", { name: "Capital letters" }).click();
  await expect(list.getByRole("listitem").first().locator("code")).toHaveText(/^[0-9A-F]{32}$/);
  await page.getByRole("textbox", { name: "How many" }).fill("12");
  await expect(list.getByRole("listitem")).toHaveCount(12);

  await page.getByRole("button", { name: "Hash text" }).click();
  await expect(page.getByText("b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9")).toBeVisible();
  await page.getByRole("textbox", { name: /Check against a hash/ }).fill("5EB63BBBE01EEED093CB22BB8F5ACDC3");
  await expect(page.getByText("It matches the MD5 hash of this text.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Time converter: a timestamp, milliseconds, zones and adding a city", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/time-converter");
  const ts = page.getByRole("textbox", { name: "Unix timestamp" });
  await ts.fill("1800000000");
  const formats = page.getByRole("definition").filter({ hasText: "2027-01-15T08:00:00.000Z" });
  await expect(formats).toBeVisible();
  await ts.fill("1800000000000");
  await expect(page.getByText("read as milliseconds")).toBeVisible();
  await expect(formats).toBeVisible();

  await page.getByRole("combobox", { name: "Time zone", exact: true }).click();
  await page.getByRole("combobox", { name: "Search time zones" }).fill("Tokyo");
  await page.getByRole("option", { name: /Tokyo/ }).click();
  await expect(page.getByText("2027-01-15T17:00:00+09:00")).toBeVisible();

  const zones = page.getByRole("region", { name: "In other time zones" });
  await zones.getByRole("button", { name: "Remove Tokyo" }).click();
  await zones.getByRole("combobox", { name: "Add a time zone" }).click();
  await page.getByRole("combobox", { name: "Search cities or zones" }).fill("Kolkata");
  await page.getByRole("option", { name: /Kolkata/ }).click();
  await expect(zones).toContainText("Kolkata");
  await page.reload();
  await expect(page.getByRole("region", { name: "In other time zones" })).toContainText("Kolkata");
  expect(errors).toEqual([]);
});

test("Lorem ipsum: counts, formats and new text", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/lorem-ipsum");
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview.locator("p")).toHaveCount(3);
  await expect(preview.locator("p").first()).toHaveText(/^Lorem ipsum dolor sit amet/);
  await page.getByRole("button", { name: "Words", exact: true }).click();
  await expect(preview).toContainText("50 words");
  await page.getByRole("button", { name: "Paragraphs" }).click();
  await page.getByRole("button", { name: "HTML" }).click();
  await expect(preview.locator("pre")).toContainText("<p>Lorem ipsum dolor sit amet");
  const before = await preview.locator("pre").textContent();
  await page.getByRole("button", { name: "New text" }).click();
  await expect(preview.locator("pre")).not.toHaveText(before ?? "");
  expect(errors).toEqual([]);
});
