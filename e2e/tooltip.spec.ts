import { expect, test, type Page } from "@playwright/test";
import { TOOLTIP_LOOK, tooltipCode, type TooltipLook } from "../src/lib/ui-theme/components/tooltip";
import { watchErrors } from "./helpers";

async function realPage(page: Page, body: string) {
  await page.goto("/ui.css");
  await page.setContent(`<!doctype html><html lang="en"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><link rel="stylesheet" href="/ui.css"></head><body class="p-4">${body}</body></html>`, { waitUntil: "load" });
}

const html = (change: Partial<TooltipLook> = {}) => tooltipCode({ ...TOOLTIP_LOOK, ...change }).html;
const middle = (body: string) => `<div style="padding: 10rem 20rem">${body}</div>`;

/** The hint's and the arrow's computed styles. */
const parts = (page: Page, nth = 0) =>
  page
    .locator(".ui-tooltip")
    .nth(nth)
    .evaluate((el) => {
      const read = (p: string) => {
        const s = getComputedStyle(el, p);
        return { display: s.display, opacity: s.opacity, bg: s.backgroundColor, color: s.color, size: s.fontSize, content: s.content, duration: s.transitionDuration, delay: s.transitionDelay, top: parseFloat(s.top), left: parseFloat(s.left), width: parseFloat(s.width), height: parseFloat(s.height) };
      };
      return { hint: read("::after"), arrow: read("::before"), box: el.getBoundingClientRect().toJSON() as DOMRect };
    });

test("the hint shows on hover after a moment, and at once from the keyboard", async ({ page }) => {
  await realPage(page, middle(html()));
  expect((await parts(page)).hint.display).toBe("none");
  await page.keyboard.press("Tab");
  expect((await parts(page)).hint.delay.split(", ")[0]).toBe("0s");
  await expect.poll(async () => (await parts(page)).hint.opacity).toBe("1");
  await page.locator("button").evaluate((b) => b.blur());
  await expect.poll(async () => (await parts(page)).hint.display).toBe("none");
  await page.locator("button").hover();
  expect((await parts(page)).hint.delay.split(", ")[0]).toBe("0.15s");
  await expect.poll(async () => (await parts(page)).hint.opacity).toBe("1");
});

test("each position puts the hint and its arrow on that side of the button", async ({ page }) => {
  for (const placement of ["top", "right", "bottom", "left"] as const) {
    for (const align of ["start", "center", "end"] as const) {
      await realPage(page, middle(html({ placement, align, transition: "none" }).replace('class="ui-tooltip', 'class="ui-tooltip ui-tooltip-open')));
      const { hint, arrow, box } = await parts(page);
      // top and left of an absolute ::after are measured from the trigger's corner.
      for (const part of [hint, arrow]) {
        const where = `${placement} ${align}`;
        if (placement === "top") expect(part.top + part.height, where).toBeLessThanOrEqual(0);
        if (placement === "bottom") expect(part.top, where).toBeGreaterThanOrEqual(box.height);
        if (placement === "left") expect(part.left + part.width, where).toBeLessThanOrEqual(0);
        if (placement === "right") expect(part.left, where).toBeGreaterThanOrEqual(box.width);
      }
    }
  }
});

test("the arrow has the hint's colour, for every background and size", async ({ page }) => {
  const backgrounds = ["", "light", "primary", "secondary", "success", "danger", "warning", "info", "#6d28d9"];
  await realPage(page, backgrounds.map((background) => middle(html({ background }))).join(""));
  for (const [i, name] of backgrounds.entries()) {
    const { hint, arrow } = await parts(page, i);
    expect(arrow.bg, name).toBe(hint.bg);
    expect(hint.color, name).not.toBe(hint.bg);
  }
  await realPage(page, middle(html()) + middle(html({ size: "md" })) + middle(html({ size: "lg", arrow: false })));
  expect((await parts(page, 0)).hint.size).toBe("12px");
  expect((await parts(page, 1)).hint.size).toBe("14px");
  expect((await parts(page, 2)).hint.size).toBe("16px");
  expect((await parts(page, 2)).arrow.content).toBe("none");
});

test("with reduced motion it doesn't move, and a hidden hint near the edge adds no scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 640 });
  await realPage(page, `<div class="d-flex justify-content-end">${html({ placement: "right", hint: "A much longer hint that would not fit beside a button at the edge" })}</div>`);
  expect((await parts(page)).hint.duration.split(", ").every((d) => parseFloat(d) === 0)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("the docs controls change the preview and the code", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/components/tooltip");
  const box = page.getByRole("article", { name: "Tooltip: Try it" });
  const hint = box.frameLocator("iframe").locator(".ui-tooltip");
  await expect(hint).toHaveClass(/ui-tooltip-open/);
  await box.getByRole("group", { name: "Position" }).getByRole("button", { name: "Right" }).click();
  await box.getByRole("group", { name: "Text size" }).getByRole("button", { name: "Large" }).click();
  await box.getByRole("group", { name: "Background" }).getByRole("button", { name: "Primary" }).click();
  await expect(hint).toHaveClass("ui-tooltip ui-tooltip-open ui-tooltip-right ui-tooltip-lg ui-tooltip-primary");
  await box.getByRole("group", { name: "Transition" }).getByRole("button", { name: "Grow" }).click();
  await expect(hint).not.toHaveClass(/ui-tooltip-open/);

  await box.getByRole("group", { name: "Background" }).getByRole("button", { name: "Light" }).click();
  await box.getByRole("group", { name: "Text colour" }).getByRole("button", { name: "White" }).click();
  await expect(box.getByRole("status")).toHaveText("Hard to read 1.0:1");
  await box.getByRole("button", { name: "Use readable text" }).click();
  await expect(box.getByRole("status")).toContainText("Readable");

  await box.getByRole("button", { name: "Code", exact: true }).click();
  await box.getByRole("group", { name: "Code to show" }).getByRole("button", { name: "Blade" }).click();
  await expect(box.locator("pre")).toContainText('placement="right" size="lg" color="light" transition="grow"');
  await expect(box.locator("pre")).not.toContainText("ui-tooltip-open");
  expect(errors).toEqual([]);
});
