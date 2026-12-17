import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { pick, watchErrors } from "./helpers";

const WORK = {
  status: "ok",
  message: {
    type: "journal-article",
    title: ["Soil moisture under plastic mulch in lowland fields"],
    "container-title": ["Tropical Field Studies"],
    author: [
      { given: "Jun Hao", family: "Lee" },
      { given: "Aminah", family: "Rahman" },
    ],
    issued: { "date-parts": [[2020, 3]] },
    volume: "8",
    issue: "2",
    page: "12-20",
    DOI: "10.5555/tfs.2020.0012",
  },
};

test("Citation generator: looks up a DOI, switches style, keeps the list and saves BibTeX", async ({ page }) => {
  const errors = watchErrors(page);
  const sent: string[] = [];
  await page.route("https://api.crossref.org/**", (route) => {
    sent.push(route.request().url());
    return route.request().url().includes("missing")
      ? route.fulfill({ status: 404, body: "Resource not found." })
      : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(WORK) });
  });
  await page.goto("/citation-generator");
  const preview = page.getByRole("main").locator("[aria-live=polite]").first();
  await expect(preview).toContainText("Yusof");

  const doi = page.getByLabel("Find a paper by its DOI");
  await doi.fill("https://doi.org/10.5555/missing");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Crossref/ })).toBeVisible();

  await doi.fill("https://doi.org/10.5555/TFS.2020.0012");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(preview).toContainText("Lee, J. H., & Rahman, A. (2020). Soil moisture under plastic mulch in lowland fields.");
  expect(sent.at(-1)).toBe("https://api.crossref.org/works/10.5555%2FTFS.2020.0012");
  await expect(page.getByRole("definition").first()).toHaveText("(Lee & Rahman, 2020)");

  await page.getByRole("button", { name: "Add to my list" }).click();
  const list = page.getByRole("region", { name: "My list" }).locator("ol");
  await expect(list.getByRole("listitem")).toHaveCount(1);

  await pick(page, "Style", "IEEE");
  await expect(list).toContainText("[1] J. H. Lee and A. Rahman,");
  await pick(page, "Style", "Vancouver");
  await expect(list).toContainText("1. Lee JH, Rahman A.");

  // The list and style come back after a reload.
  await page.reload();
  await expect(page.getByRole("region", { name: "My list" }).locator("ol").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("combobox", { name: "Style", exact: true })).toContainText("Vancouver");

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as BibTeX" }).click()]);
  expect(dl.suggestedFilename()).toBe("references.bib");
  const bib = readFileSync(await dl.path(), "utf8");
  expect(bib).toContain("@article{lee2020");
  expect(bib).toContain("doi     = {10.5555/tfs.2020.0012}");

  await page.getByRole("button", { name: "Clear the list" }).click();
  await expect(page.getByText("Your list is empty.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("region", { name: "My list" }).locator("ol").getByRole("listitem")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("BibTeX & RIS converter: takes out the repeat, writes RIS and hands the list to the citation generator", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/bibtex-ris-converter");
  const out = page.getByLabel(/^The references as /);
  await expect(out).toContainText("TY  - JOUR");
  await expect(page.getByRole("list", { name: "What changed" })).toContainText("tan2023shade is the same as tan2023 (same DOI), so it was taken out.");
  const ris = await out.textContent();
  expect(ris!.match(/^TY {2}- /gm)).toHaveLength(6);

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download .+\.ris$/ }).click()]);
  expect(readFileSync(await dl.path(), "utf8")).toBe(ris);

  await page.getByRole("group", { name: "Change to" }).getByRole("button", { name: "BibTeX" }).click();
  await expect(out).toContainText("@article{");
  await page.getByRole("group", { name: "Change to" }).getByRole("button", { name: "CSL JSON" }).click();
  expect(JSON.parse((await out.textContent())!)).toHaveLength(6);

  await page.getByRole("textbox", { name: "Your references" }).fill("TY  - BOOK\nAU  - Hassan, Nurul\nTI  - Field methods for small ecology projects\nPY  - 2021\nPB  - Northgate Academic\nER  - \n");
  await expect(out).toContainText('"title": "Field methods for small ecology projects"');
  await page.getByRole("button", { name: "Format as references" }).click();
  await expect(page).toHaveURL(/\/citation-generator$/);
  await expect(page.getByRole("region", { name: "My list" }).locator("ol")).toContainText("Hassan, N. (2021). Field methods for small ecology projects.");
  expect(errors).toEqual([]);
});

test("Charts from CSV: draws every type from the sample and downloads a 300 dpi PNG", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/charts-from-csv");
  const fig = page.getByRole("figure", { name: "Preview" });
  await expect(fig.locator("svg")).toBeVisible();
  const types = page.getByRole("group", { name: "Chart type" });
  for (const t of ["Bar", "Line", "Scatter", "Box", "Histogram"]) {
    await types.getByRole("button", { name: t }).click();
    await expect(types.getByRole("button", { name: t })).toHaveAttribute("aria-pressed", "true");
    await expect(fig.locator("svg"), t).toBeVisible();
    await expect(fig.locator("svg rect, svg path, svg circle").first(), t).toBeAttached();
  }
  await types.getByRole("button", { name: "Bar" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  const png = readFileSync(await dl.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1004); // 85 mm at 300 dpi
  const phys = png.indexOf("pHYs");
  expect(phys).toBeGreaterThan(0);
  expect(png.readUInt32BE(phys + 4)).toBe(11811); // 300 dpi in pixels per metre

  await page.getByRole("textbox", { name: "Your data" }).fill("Group,Score\nA,3\nA,5\nB,8\nB,6\n");
  await expect(fig.locator("svg")).toContainText("Score");
  await page.getByRole("textbox", { name: "Your data" }).fill("Name\nAna\n");
  await expect(fig).toContainText("Pick a column of numbers to draw.");
  expect(errors).toEqual([]);
});
