import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { makePng, pngWithBox, readPng, watchErrors } from "./helpers";

const saved = async (page: Page, click: () => Promise<unknown>) => {
  const [d] = await Promise.all([page.waitForEvent("download"), click()]);
  return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
};
const code = (page: Page, name = "CSS") => page.getByRole("main").locator(`pre[aria-label="${name}"]`);

test("CSS effects: every effect gives its own CSS, and a slider changes it", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/css-effects");
  await expect(code(page)).toContainText("backdrop-filter: blur(14px)");
  const blur = page.getByRole("slider", { name: "Blur" });
  await blur.focus();
  await page.keyboard.press("ArrowRight");
  await expect(code(page)).toContainText("backdrop-filter: blur(15px)");

  const seen = new Set<string>();
  const tiles = page.getByRole("group", { name: "Effect" }).getByRole("button");
  await expect(tiles).toHaveCount(8);
  for (let i = 0; i < 8; i++) {
    await tiles.nth(i).click();
    await expect(tiles.nth(i)).toHaveAttribute("aria-pressed", "true");
    seen.add((await code(page).textContent())!);
  }
  expect(seen.size).toBe(8);

  await page.getByRole("button", { name: "Loading" }).click();
  await expect(code(page)).toContainText("prefers-reduced-motion");
  await page.getByRole("button", { name: "Copy the CSS" }).click();
  expect(errors).toEqual([]);
});

test("Patterns: pick one, save a PNG that repeats without seams, and an SVG tile", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/pattern-generator");
  await page.getByRole("button", { name: "Hexagons" }).click();
  await expect(code(page)).toContainText("background-size");
  const [w, h] = (await code(page).textContent())!.match(/background-size: ([\d.]+)px ([\d.]+)px/)!.slice(1).map(Number);
  const pic = await saved(page, () => page.getByRole("button", { name: "Download PNG" }).click());
  expect(pic.name).toBe("hexagons-1920x1080.png");
  const img = readPng(pic.data);
  expect([img.width, img.height]).toEqual([1920, 1080]);
  // A thin gap between tiles would show as a background-coloured line. Compare a tile's edge with the same line one tile on.
  const at = (x: number, y: number) => [...img.rgba.slice((y * 1920 + x) * 4, (y * 1920 + x) * 4 + 3)];
  const tw = Math.round(w);
  const th = Math.round(h);
  let off = 0;
  for (let y = 0; y < th; y++) for (const x of [0, 1, tw - 1]) if (at(x, y).some((v, i) => Math.abs(v - at(x + tw * 3, y)[i]) > 60)) off++;
  expect(off).toBeLessThan(th * 0.15);

  const tile = await saved(page, () => page.getByRole("button", { name: "Download SVG tile" }).click());
  expect(tile.name).toBe("hexagons-tile.svg");
  expect(tile.data.toString()).toContain("<svg");

  await page.getByRole("button", { name: "Soft colours", exact: true }).click();
  await expect(code(page)).toContainText("radial-gradient");
  const soft = await saved(page, () => page.getByRole("button", { name: "Download PNG" }).click());
  expect(soft.name).toBe("soft-colours-1920x1080.png");
  expect(errors).toEqual([]);
});

test("Type scale: fluid sizes, fixed sizes, and the three kinds of code", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/type-scale");
  const out = code(page, "Code");
  await expect(out).toContainText("--text-base: clamp(1rem, 0.949rem + 0.227vw, 1.125rem);");
  await page.getByRole("button", { name: "Larger sizes: fewer" }).click();
  await expect(out).not.toContainText("--text-5xl");
  await page.getByRole("button", { name: "Sass", exact: true }).click();
  await expect(out).toContainText("$text-base:");
  await page.getByRole("button", { name: "Tailwind", exact: true }).click();
  await expect(out).toContainText("@theme");
  await page.getByRole("button", { name: "Fixed", exact: true }).click();
  await expect(out).not.toContainText("clamp(");
  await expect(page.getByText("On a desktop", { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Color blindness check: your picture, the download, and fixing two colours", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/color-blindness-check");
  const mixed = page.getByRole("list", { name: "Colours that get mixed up" });
  await expect(mixed).toContainText("Green and red");
  // Red box on green: the two mix up for green-weak eyes.
  await page.locator("input[type=file]").first().setInputFiles(pngWithBox("map.png", 300, 200, [46, 160, 80], [218, 68, 48]));
  await expect(page.getByRole("img", { name: "map.png" })).toBeVisible();
  await page.getByRole("button", { name: /^No colour/ }).click();
  const out = await saved(page, () => page.getByRole("button", { name: "Download the picture" }).click());
  expect(out.name).toBe("map-no-colour.png");
  const p = readPng(out.data);
  expect([p.width, p.height]).toEqual([300, 200]);
  expect(Math.abs(p.rgba[0] - p.rgba[1])).toBeLessThan(3);

  await page.getByRole("button", { name: /^Green-weak/ }).click();
  await page.getByRole("button", { name: "Your colours", exact: true }).click();
  const before = await mixed.getByRole("listitem").count();
  expect(before).toBeGreaterThan(0);
  await mixed.getByRole("button", { name: /^Fix/ }).first().click();
  await expect(async () => expect(await mixed.getByRole("listitem").count()).toBeLessThan(before)).toPass();
  expect(errors).toEqual([]);
});

test("Link preview image: the words reach the picture's name and the tags, safely", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/link-preview-image");
  await page.getByLabel("Title", { exact: true }).fill('Tea & "toast"');
  await page.getByLabel("Your site").fill("tea.example");
  const tags = code(page, "Tags for your page's head");
  await expect(tags).toContainText('content="Tea &amp; &quot;toast&quot;"');
  await expect(tags).toContainText("https://tea.example");
  const out = await saved(page, () => page.getByRole("button", { name: "Download PNG" }).click());
  const p = readPng(out.data);
  expect([p.width, p.height]).toEqual([1200, 630]);
  for (const view of ["In a chat", "In a feed"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await expect(page.getByRole("img", { name: /^Link preview picture/ })).toBeVisible();
  }
  // With a photo the file is a JPG.
  await page.getByRole("button", { name: "Picture beside" }).click();
  await page.locator("input[type=file]").first().setInputFiles(pngWithBox("photo.png"));
  const jpg = await saved(page, () => page.getByRole("button", { name: /^Download/ }).click());
  expect(jpg.name).toMatch(/\.jpg$/);
  expect([...jpg.data.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  expect(errors).toEqual([]);
});

test("Image compare: two pictures at once, the places that changed, every view saves", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/image-compare");
  const places = page.getByRole("list", { name: "Places that changed" });
  await expect(places.getByRole("listitem")).toHaveCount(4);
  const input = page.locator("input[type=file]").first();
  await input.setInputFiles([pngWithBox("old.png"), pngWithBox("new.png", 400, 300, [255, 255, 255], [40, 90, 220])]);
  await expect(page.getByText("old.png")).toBeVisible();
  await expect(page.getByText("new.png")).toBeVisible();
  await expect(places.getByRole("listitem")).toHaveCount(1);
  await expect(places).toContainText("Middle centre");
  await places.getByRole("button").click();

  const shot = await saved(page, () => page.getByRole("button", { name: "Download this view" }).click());
  expect(shot.name).toBe("what-changed.png");
  for (const [view, file, width] of [
    ["Slide", "compare.png", 400],
    ["Both", "side-by-side.png", 816],
    ["Fade", "fade.png", 400],
  ] as const) {
    await page.getByRole("button", { name: view, exact: true }).click();
    const d = await saved(page, () => page.getByRole("button", { name: "Download this view" }).click());
    expect(d.name).toBe(file);
    expect(readPng(d.data).width).toBe(width);
  }

  await input.setInputFiles([pngWithBox("a.png"), pngWithBox("b.png")]);
  await expect(page.getByText("The pictures are the same.").or(page.getByText("No differences above the level you ignore."))).toBeVisible();
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.getByRole("button", { name: "Choose the first picture" })).toBeVisible();
  await input.setInputFiles([{ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }]);
  await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("SVG optimizer: makes files smaller in a worker, and gives SVG, React and CSS", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/svg-optimizer");
  const files = page.getByRole("list", { name: "SVG files" });
  await expect(files.getByText(/^−\d+%$/)).toHaveCount(3, { timeout: 20_000 });
  await expect(page.getByText("Looks the same as before.")).toBeVisible();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24.0000" height="24.0000" viewBox="0 0 24 24"><!-- a note --><g><path fill="none" stroke="#ff0000" stroke-width="2" d="M 4.000000 4.000000 L 20.000000 4.000000 L 20.000000 20.000000 Z"/></g></svg>`;
  await page.locator("input[type=file]").first().setInputFiles([{ name: "arrow-up.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) }]);
  await expect(files.getByRole("listitem")).toHaveCount(1);
  const out = code(page, "Code");
  await expect(out).not.toContainText("a note");
  await expect(files.getByText(/^−\d+%$/)).toHaveCount(1);
  await page.getByRole("switch", { name: /Use the text colour/ }).click();
  await expect(out).toContainText("currentColor");
  await page.getByRole("button", { name: "React", exact: true }).click();
  await expect(out).toContainText("ArrowUp");
  await expect(out).toContainText("strokeWidth");
  await page.getByRole("button", { name: "CSS", exact: true }).click();
  await expect(out).toContainText("data:image/svg+xml");
  const d = await saved(page, () => page.getByRole("button", { name: /^Download/ }).click());
  expect(d.name).toBe("arrow-up.svg");
  expect(d.data.length).toBeLessThan(svg.length);

  await page.getByRole("button", { name: "Clear" }).click();
  await page.getByLabel("SVG code").fill("<svg xmlns='http://www.w3.org/2000/svg'><g><broken</svg>");
  await page.getByRole("button", { name: "Use this code" }).click();
  await expect(files).toContainText("Can't read it", { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("Markdown editor: buttons, undo, lists, kept text and safe HTML", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/markdown-editor");
  const box = page.getByRole("textbox", { name: "Markdown" });
  const look = page.getByRole("region", { name: "How it looks" });
  await expect(look.getByRole("heading", { name: "Trail guide" })).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(box).toHaveValue("");
  await box.press("Control+z");
  await expect(box).toHaveValue(/Trail guide/);

  await box.fill("hello");
  await box.selectText();
  await page.getByRole("button", { name: "Bold" }).click();
  await expect(box).toHaveValue("**hello**");
  await page.getByRole("button", { name: "Bold" }).click();
  await expect(box).toHaveValue("hello");
  await box.press("Control+z");
  await expect(box).toHaveValue("**hello**");

  await box.fill("");
  await box.pressSequentially("1. one");
  await box.press("Enter");
  await box.pressSequentially("two");
  await box.press("Enter");
  await box.press("Enter");
  await expect(box).toHaveValue("1. one\n2. two\n");

  await box.fill('# Plan\n\n<img src=x onerror="window.hit=1">\n\n[bad](javascript:alert(1)) and [good](https://example.com)\n\n- [x] done');
  await expect(look.getByRole("link")).toHaveCount(1);
  await expect(look.locator("img")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { hit?: number }).hit)).toBeUndefined();

  await page.getByRole("button", { name: "Save" }).click();
  const md = await saved(page, () => page.getByRole("menuitem", { name: /Markdown file/ }).click());
  expect(md.name).toMatch(/^plan\.md$/i);
  await page.getByRole("button", { name: "Save" }).click();
  const html = await saved(page, () => page.getByRole("menuitem", { name: /Web page/ }).click());
  expect(html.data.toString()).toContain("<h1>Plan</h1>");
  expect(html.data.toString()).not.toContain("<img");

  await page.waitForTimeout(600);
  await page.reload();
  await expect(box).toHaveValue(/# Plan/);
  expect(errors).toEqual([]);
});

test("Markdown editor: opens a file and carries on in the Docs builder", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/markdown-editor");
  await page.locator("input[type=file]").first().setInputFiles([{ name: "readme.md", mimeType: "text/markdown", buffer: Buffer.from("# River walk\r\n\r\nBring water.\r\n\r\n## Route\r\n\r\n- Bridge\r\n- Hill\r\n") }]);
  await expect(page.getByRole("region", { name: "How it looks" }).getByRole("heading", { name: "River walk" })).toBeVisible();
  await page.getByRole("button", { name: "Open in Docs builder" }).click();
  await expect(page).toHaveURL(/\/docs-builder/);
  await expect(page.getByRole("main").getByText("Bring water.").first()).toBeVisible();
  await expect(page.getByRole("main").getByText("Bridge").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("AI tools: in the bar from a laptop up, under More below that, and a page with links to each tool", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/tools");
  const bar = page.locator("header");
  await bar.getByRole("link", { name: "AI tools" }).hover();
  const card = page.getByRole("region", { name: "Section preview" });
  await expect(card.getByText("4 tools · runs in your browser")).toBeVisible();
  await expect(card.getByRole("link", { name: "Voice cleanup" })).toHaveAttribute("href", "/voice-cleanup");
  await bar.getByRole("link", { name: "AI tools", exact: true }).click();
  await expect(page).toHaveURL(/\/ai-tools/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("AI tools");
  const main = page.getByRole("main");
  for (const slug of ["text-from-picture", "upscale-image", "voice-cleanup", "remove-background"]) await expect(main.locator(`a[href="/${slug}"]`).first()).toBeVisible();
  // Only finished tools are named, and the page explains how to choose one.
  await expect(main.getByText(/\bsoon\b/i)).toHaveCount(0);
  await expect(main.getByRole("heading", { name: "Which one do you need?" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain("/ai-tools</loc>");

  await page.setViewportSize({ width: 820, height: 900 });
  await page.goto("/tools");
  await expect(bar.getByRole("link", { name: "AI tools" })).toBeHidden();
  await bar.getByRole("button", { name: "More" }).click();
  await page.getByRole("link", { name: /^AI tools/ }).last().click();
  await expect(page).toHaveURL(/\/ai-tools/);
  expect(errors).toEqual([]);
});

test("Image compare takes a dropped picture on the empty side", async ({ page }) => {
  await page.goto("/image-compare");
  await page.getByRole("button", { name: "Start again" }).click();
  await page.evaluate(
    ([b64]) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], "second.png", { type: "image/png" }));
      const on = document.querySelector('[data-slot="1"]')!;
      for (const type of ["dragenter", "dragover", "drop"]) on.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
    },
    [makePng(60, 40).toString("base64")],
  );
  await expect(page.locator('[data-slot="1"]')).toContainText("second.png");
  await expect(page.locator('[data-slot="0"]')).toContainText("First picture");
});

test("Image compare: the first paste goes on the left and the second on the right", async ({ page }) => {
  await page.goto("/image-compare");
  await page.getByRole("button", { name: "Start again" }).click();
  const paste = (name: string) =>
    page.evaluate(
      ([b64, n]) => {
        const dt = new DataTransfer();
        dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n, { type: "image/png" }));
        document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      },
      [makePng(60, 40).toString("base64"), name],
    );
  await paste("one.png");
  await expect(page.locator('[data-slot="0"]')).toContainText("one.png");
  await paste("two.png");
  await expect(page.locator('[data-slot="1"]')).toContainText("two.png");
  await expect(page.locator('[data-slot="0"]')).toContainText("one.png");
});
