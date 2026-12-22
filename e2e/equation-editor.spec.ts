import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { FORMULAS, KEYS } from "../src/lib/research/equation";
import { watchErrors } from "./helpers";

test.use({ actionTimeout: 15_000 });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const latex = (page: Page) => page.getByRole("textbox", { name: "LaTeX", exact: true });
const box = (page: Page) => page.locator("math-field");
const picture = (page: Page) => page.getByRole("img", { name: "The picture you’ll save" });

/** Opens the editor, and notes anything it asks another site for, any file that's missing and any blocked request. */
async function open(page: Page) {
  const errors = watchErrors(page);
  const own = new URL(test.info().project.use.baseURL!).origin;
  page.on("request", (r) => {
    const u = r.url();
    if (/^(data|blob):/.test(u) || u.startsWith(own) || /googlesyndication|adtrafficquality|doubleclick|google\.com|gstatic|cloudflareinsights/.test(u)) return;
    errors.push(`Asked another site: ${u}`);
  });
  page.on("response", (r) => r.status() >= 400 && r.url().startsWith(own) && errors.push(`${r.status()} ${r.url()}`));
  await page.goto("/equation-editor");
  await expect(box(page)).toBeVisible({ timeout: 20_000 });
  return errors;
}
async function saved(page: Page, name: string) {
  const wait = page.waitForEvent("download");
  await press(page, name);
  const d = await wait;
  return { name: d.suggestedFilename(), bytes: await readFile(await d.path()) };
}

test("Equation editor: type an equation, fix the LaTeX, and save it as PNG and SVG", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await open(page);
  await expect(page.getByText("Write an equation first.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeDisabled();

  // The first key right after the click counts.
  await box(page).click();
  await page.keyboard.type("y=x^2");
  await expect(latex(page)).toHaveValue("y=x^2");
  await expect(picture(page)).toBeVisible();

  const png = await saved(page, "Download PNG");
  expect(png.name).toBe("equation.png");
  const m = await sharp(png.bytes).metadata();
  expect(Math.round(m.density!)).toBe(300);
  expect(m.hasAlpha).toBe(true);
  await expect(page.getByText("Saved equation.png.")).toBeVisible();
  // Clear at the corner, and ink somewhere.
  const { data } = await sharp(png.bytes).raw().toBuffer({ resolveWithObject: true });
  expect(data[3]).toBe(0);
  expect(data.some((v, i) => i % 4 === 3 && v === 255)).toBe(true);

  await latex(page).fill("\\frac{1}{x");
  await expect(page.getByText("A closing } is missing.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeDisabled();
  await latex(page).fill("\\foo+1");
  await expect(page.getByText("\\foo isn’t a LaTeX command this tool knows.")).toBeVisible();

  // Table lines and boxes carry their own thickness, and nothing depends on this page.
  await latex(page).fill("\\begin{array}{c|c}a&b\\\\\\hline c&d\\end{array}\\boxed{\\cancel{x}}");
  await press(page, "SVG");
  await press(page, "White");
  const svg = (await saved(page, "Download SVG")).bytes.toString("utf8");
  expect(svg).toMatch(/^<svg [^>]*width="[\d.]+pt"/);
  expect(svg).toContain('fill="#ffffff"');
  expect(svg.match(/stroke-width="70"/g)).toHaveLength(2);
  expect(svg).not.toMatch(/currentColor|class=|data-|mjx|NaN/);
  await sharp(Buffer.from(svg)).png().toBuffer();

  // Typed words of the box's own come out as LaTeX every program knows.
  await press(page, "Clear the equation");
  await page.keyboard.type("dx");
  await expect(latex(page)).toHaveValue("\\mathrm{d}x");
  await press(page, "Copy LaTeX");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("\\mathrm{d}x");
  await press(page, "Copy MathML");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^<math [\s\S]*<mi/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toContain("data-");
  expect(errors).toEqual([]);
});

test("Equation editor: every formula draws, and typing goes on after a button", async ({ page }) => {
  const errors = await open(page);
  for (const [name] of FORMULAS) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByText(/pixels, \d+ mm wide on paper\.$/), name).toBeVisible();
    await expect(page.getByRole("button", { name }).locator("svg"), name).toBeVisible();
  }
  // What the box makes of a formula is still LaTeX the picture understands.
  // Letters typed straight after a button go in too.
  await press(page, "Clear the equation");
  await press(page, "Greek");
  await press(page, "Alpha");
  await page.keyboard.type("+z");
  await expect(latex(page)).toHaveValue("\\alpha+z");
  expect(errors).toEqual([]);
});

for (const [tab, keys] of Object.entries({ Structures: KEYS.common, Greek: KEYS.greek, Signs: KEYS.signs }))
  test(`Equation editor: every button under ${tab} draws, and works in the box`, async ({ page }) => {
    const errors = await open(page);
    await press(page, tab);
    await box(page).click();
    for (const k of keys) {
      await page.keyboard.type("x");
      await expect(latex(page)).toHaveValue("x");
      await press(page, k.name);
      await expect(page.getByRole("button", { name: k.name, exact: true }).locator("svg"), k.name).toBeVisible();
      // Fill the empty boxes the way people do: type, then Tab.
      for (let i = 0; i < 5 && /placeholder/.test(await latex(page).inputValue()); i++) {
        await page.keyboard.type("a");
        await page.keyboard.press("Tab");
      }
      await expect(latex(page), k.name).not.toHaveValue(/placeholder|^x$/);
      await expect(page.getByRole("button", { name: "Download PNG" }), `${k.name}: ${await latex(page).inputValue()}`).toBeEnabled();
      await press(page, "Clear the equation");
    }
    expect(errors).toEqual([]);
  });

test("Equation editor: kept equations come back, and links or loading code do nothing", async ({ page }) => {
  const errors = await open(page);
  await page.getByRole("button", { name: "Chi-square" }).click();
  await press(page, "Keep this one");
  await expect(page.getByRole("heading", { name: "Kept equations (1)" })).toBeVisible();
  await page.reload();
  await press(page, "Open equation 1");
  await expect(latex(page)).toHaveValue(/\\chi\^2/);
  await press(page, "Remove equation 1");
  await expect(page.getByText("They stay in this browser.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("localtab:equations"))).toBeNull();

  for (const bad of ["\\href{https://example.com}{x}", "\\require{html}x", "\\ce{H2O}", "\\newcommand{\\q}{1}\\q", "\\style{color:red}{x}", "\\class{a}{x}", "\\cssId{main}{x}", "\\q"]) {
    await latex(page).fill(bad);
    await expect(page.locator("#eq-wrong"), bad).not.toBeEmpty();
    await expect(page.getByRole("button", { name: "Download PNG" }), bad).toBeDisabled();
  }
  // Letters from other alphabets are fine.
  await latex(page).fill("\\text{样本 é}\\times\\mathbb{R}\\mathcal{L}\\mathfrak{g}\\boldsymbol{\\beta}");
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeEnabled();
  // Numbers don't add up over time.
  for (const t of ["\\label{a}x", "\\label{a}y"]) {
    await latex(page).fill(t);
    await expect(page.getByRole("button", { name: "Download PNG" }), t).toBeEnabled();
  }
  await latex(page).fill("x\\tag{1}");
  await expect(page.locator("#eq-wrong")).toContainText("\\tag");
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("Equation editor: the phone's keyboard can open, and what it sends goes in", async ({ page }) => {
    const errors = await open(page);
    await box(page).tap();
    // A phone's keyboard opens for a field with this mode, and sends text instead of keys.
    await expect(box(page).locator("[part=keyboard-sink]")).toHaveAttribute("inputmode", "text");
    await page.keyboard.insertText("a");
    await page.keyboard.insertText("+");
    await page.keyboard.insertText("b");
    await expect(latex(page)).toHaveValue("a+b");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});

test("Equation editor: a file that doesn't load can be tried again", async ({ page }) => {
  await page.route("**/startup.js", (r) => r.abort());
  await page.goto("/equation-editor");
  await expect(page.getByText("The editor didn’t load")).toBeVisible();
  await page.unroute("**/startup.js");
  await press(page, "Try again");
  await expect(box(page)).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Mean", exact: false }).first().click();
  await expect(picture(page)).toBeVisible();
});

test.describe("with a shaky connection", () => {
  // Past the service worker, so the files can be held back.
  test.use({ serviceWorkers: "block" });
  test("Equation editor: letters that don't arrive aren't blamed on the LaTeX, and come with the next try", async ({ page }) => {
    await page.goto("/equation-editor");
    await expect(box(page)).toBeVisible({ timeout: 20_000 });
    const ready = page.getByRole("button", { name: "Download PNG" });
    // Lost once: it loads again by itself.
    let lose = 1;
    await page.route("**/dynamic/fraktur.js", (r) => (lose-- > 0 ? r.abort() : r.continue()));
    await latex(page).fill("\\mathfrak{g}");
    await expect(ready).toBeEnabled({ timeout: 15_000 });
    // Lost for longer: it says so, and other equations still draw.
    let off = true;
    await page.route("**/extensions/enclose.js", (r) => (off ? r.abort() : r.continue()));
    await latex(page).fill("\\cancel{x}");
    await expect(page.locator("#eq-wrong")).toContainText("didn’t load", { timeout: 15_000 });
    await expect(ready).toBeDisabled();
    await latex(page).fill("x+1");
    await expect(ready).toBeEnabled({ timeout: 15_000 });
    await latex(page).fill("\\cancel{y}");
    await expect(page.locator("#eq-wrong")).toContainText("didn’t load", { timeout: 15_000 });
    off = false;
    await press(page, "Try again");
    await expect(ready).toBeEnabled({ timeout: 15_000 });
    await expect(page.locator("#eq-wrong")).toBeEmpty();
  });
});
