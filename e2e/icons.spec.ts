import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { watchErrors } from "./helpers";

test("icon library: search, copy in every format, and download", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = watchErrors(page);
  await page.goto("/icons");
  await expect(page.getByRole("heading", { name: "Icons", level: 1 })).toBeVisible();
  // The count above the grid (the facts line says it too).
  await expect(page.getByText(/^1,512 icons$/).last()).toBeVisible();

  // Everyday words find the icon: "delete" finds the bin.
  await page.getByLabel("Search icons").fill("delete");
  const trash = page.locator('button[title="trash"]');
  await trash.click();
  await expect(page).toHaveURL(/#trash$/);
  const panel = page.getByRole("complementary", { name: "Icon: trash" });
  await expect(panel.getByText("Also called trash-2")).toBeVisible();

  const code = panel.locator("pre code").first();
  await panel.getByRole("button", { name: "Blade", exact: true }).click();
  await expect(code).toHaveText('<x-pt.icon name="trash" />');

  // Size and colour go into the code.
  await page.getByRole("group", { name: "Icon size" }).getByRole("button", { name: "32" }).click();
  await page.getByRole("group", { name: "Icon colour" }).getByRole("button", { name: "Primary" }).click();
  await expect(code).toHaveText('<x-pt.icon name="trash" size="32" color="primary" />');
  await panel.getByRole("button", { name: "HTML", exact: true }).click();
  await expect(code).toContainText('class="ui-icon ui-text-primary" style="width: 32px; height: 32px"');
  await expect(panel.getByRole("button", { name: "Tailwind", exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: /^Copy trash as HTML/ }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('class="ui-icon ui-text-primary"');

  // Remembered on the next visit.
  await page.reload();
  await expect(page.getByRole("group", { name: "Icon size" }).getByRole("button", { name: "32" })).toHaveAttribute("aria-pressed", "true");

  // The icon in ui.css buttons, previewed in the library's theme.
  await expect(page.getByRole("complementary", { name: "Icon: trash" }).frameLocator("iframe").locator(".ui-btn-icon svg")).toBeVisible();

  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByRole("complementary").getByRole("button", { name: "SVG", exact: true }).click()]);
  expect(svg.suggestedFilename()).toBe("trash.svg");
  expect(readFileSync((await svg.path())!, "utf8")).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="32" height="32"/);
  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("complementary").getByRole("button", { name: "PNG", exact: true }).click()]);
  expect(readFileSync((await png.path())!).subarray(1, 4).toString()).toBe("PNG");

  // No match: a friendly message with words to try.
  await page.getByLabel("Search icons").fill("qqqzzz");
  await expect(page.getByText("No icons match “qqqzzz”.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("categories narrow the grid", async ({ page }) => {
  await page.goto("/icons");
  await page.getByRole("group", { name: "Categories" }).getByRole("button", { name: "Commerce" }).click();
  await expect(page.getByText(/^\d+ of 1,512 icons$/)).toBeVisible();
  await expect(page.locator('button[title="shopping-cart"]')).toBeVisible();
});

test("icon maker: presets, PNG, and on to Icon Refactor", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/icons#maker");
  const presets = page.getByRole("group", { name: "Start from" });
  await expect(page.getByText("rocket-bold · App icon")).toBeVisible();
  await presets.getByRole("button", { name: "Feature" }).click();
  await expect(presets.getByRole("button", { name: "Feature" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("rocket-bold · Feature")).toBeVisible();
  // Changing a setting leaves the preset.
  await page.getByRole("group", { name: "Background shape" }).getByRole("button", { name: "Square" }).click();
  await expect(page.getByText("rocket-bold · Custom")).toBeVisible();

  await page.getByRole("group", { name: "Export size" }).getByRole("button", { name: "128" }).click();
  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PNG", exact: true }).click()]);
  expect(png.suggestedFilename()).toBe("rocket-bold-128.png");
  const bytes = readFileSync((await png.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect(bytes.readUInt32BE(16)).toBe(128); // width in the PNG header

  await page.getByRole("button", { name: "Open it in Icon Refactor" }).click();
  await expect(page).toHaveURL(/\/icon-refactor$/);
  await expect(page.getByRole("button", { name: "Next →" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("icon maker: Phosphor weights, and the library hands an icon over in its weight", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/icons#heart-fill");
  await page.getByRole("complementary", { name: "Icon: heart-fill" }).getByRole("button", { name: "Open in Icon maker" }).click();
  await expect(page).toHaveURL(/#maker$/);
  await expect(page.getByText("heart-fill · Custom")).toBeVisible();
  const weights = page.getByRole("group", { name: "Icon weight" });
  await expect(weights.getByRole("button")).toHaveText(["Thin", "Light", "Regular", "Bold", "Fill", "Duotone"]);
  await expect(weights.getByRole("button", { name: "Fill" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "Stroke" })).toHaveCount(0);

  // Another weight loads and draws, and the choice is remembered.
  await weights.getByRole("button", { name: "Duotone" }).click();
  await expect(page.getByText("heart-duotone · Custom")).toBeVisible();
  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "SVG", exact: true }).click()]);
  expect(svg.suggestedFilename()).toBe("heart-duotone-512.svg");
  expect(readFileSync((await svg.path())!, "utf8")).toContain('viewBox="0 0 256 256"');
  await page.reload();
  await expect(page.getByRole("group", { name: "Icon weight" }).getByRole("button", { name: "Duotone" })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("on a phone: details open in a sheet, with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/icons?add=anchor");
  // The bar for your ticked icons is on top of the page's controls, not under them.
  const get = page.getByRole("button", { name: "Get these icons" });
  await expect(get).toBeInViewport();
  await expect.poll(() => get.evaluate((b) => ((r) => document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b)(b.getBoundingClientRect()))).toBe(true);
  await page.getByLabel("Search icons").fill("home");
  await page.locator('button[title="house"]').click();
  const sheet = page.getByRole("dialog", { name: "Icon: house" });
  await expect(sheet).toBeVisible();
  // Pinned to the bottom of the screen, once its slide-in has finished.
  await expect.poll(async () => Math.round(((b) => b.y + b.height)((await sheet.boundingBox())!))).toBe(844);
  await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page.locator('button[title="house"]')).toBeFocused();
});

test("scrolling: the search bar stays at the top, with nothing showing above or through it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/icons");
  const bar = page.getByLabel("Search icons").locator("xpath=ancestor::div[contains(@class,'sticky')][1]");
  await expect(page.locator('button[title="acorn"]')).toBeVisible();
  await page.mouse.wheel(0, 1500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
  const box = (await bar.boundingBox())!;
  expect(Math.round(box.y)).toBe(0);
  // Whatever is at the top of the screen and just under the search box belongs to the bar, not an icon.
  const hits = await page.evaluate(([y1, y2]) => [5, y1, y2].map((y) => !!document.elementFromPoint(640, y)?.closest("ul button[title]")), [Math.round(box.height / 2), Math.round(box.height - 3)]);
  expect(hits).toEqual([false, false, false]);
  // The details panel sits below the bar.
  const panel = (await page.getByRole("complementary", { name: /^Icon:/ }).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(box.y + box.height);
});

const choose = async (page: Page) => {
  await page.getByRole("button", { name: "Export icons" }).click();
  await page.getByRole("button", { name: /^Choose icons/ }).click();
};

test("the library opens plain: nothing to tick until you export", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/icons#trash");
  await expect(page.locator('button[title="acorn"]')).toBeVisible();
  const ticks = page.getByRole("button", { name: /^Tick/ });
  const bar = page.getByRole("status", { name: "Your icons" });
  await expect(ticks).toHaveCount(0);
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open my icon file" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Steps" })).toHaveCount(0);

  await choose(page);
  await expect(page.getByRole("button", { name: "Tick acorn", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tick it" })).toBeVisible();
  await expect(bar).toContainText("0 icons ticked");
  await page.getByRole("button", { name: "Back to the library" }).click();
  await expect(ticks).toHaveCount(0);
  await expect(bar).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("export: download the whole library", async ({ page }) => {
  await page.goto("/icons");
  await page.getByRole("button", { name: "Export icons" }).click();
  const dialog = page.getByRole("dialog", { name: "Export icons" });
  const all = dialog.getByRole("button", { name: /^Download all 1,512 icons/ });
  await expect(all).toContainText(/\d+\.\d KB/);
  const [file] = await Promise.all([page.waitForEvent("download"), all.click()]);
  expect(file.suggestedFilename()).toBe("ui-icons.min.svg");
  const text = readFileSync((await file.path())!, "utf8");
  expect(text.match(/<symbol /g)!.length).toBeGreaterThan(1500);
  // The components call some icons by their older names.
  expect(text).toContain('id="ui-i-trash-2"');
  await dialog.getByRole("button", { name: "How to use it" }).click();
  await expect(page.getByText("public/ui-icons.min.svg", { exact: true })).toBeVisible();

  // Escape closes the dialog.
  await page.getByRole("button", { name: "Back to the library" }).click();
  await page.getByRole("button", { name: "Export icons" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("export: several weights in one file, each icon under its own name", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/icons");
  await page.getByRole("button", { name: "Export icons" }).click();
  const dialog = page.getByRole("dialog", { name: "Export icons" });
  const weight = (name: string) => dialog.getByRole("group", { name: "Weights for the whole library" }).getByRole("button", { name, exact: true });
  const names = dialog.getByRole("list", { name: "Names you'll write" }).locator("code");
  const symbol = (text: string, id: string) => new RegExp(`<symbol id="ui-i-${id}"[^>]*>(.*?)</symbol>`).exec(text)?.[1];
  const download = async () => {
    const button = dialog.getByRole("button", { name: /^Download all 1,512 icons/ });
    await expect(button).toBeEnabled();
    const [file] = await Promise.all([page.waitForEvent("download"), button.click()]);
    return readFileSync((await file.path())!, "utf8");
  };
  await expect(weight("Regular")).toHaveAttribute("aria-pressed", "true");
  await expect(names).toHaveText(["floppy-disk"]);
  // The last weight can't be turned off.
  await weight("Regular").click();
  await expect(weight("Regular")).toHaveAttribute("aria-pressed", "true");
  const regular = await download();

  await weight("Fill").click();
  await expect(names).toHaveText(["floppy-disk", "floppy-disk-fill"]);
  await expect(dialog.getByRole("button", { name: /^Download all 1,512 icons in 2 weights/ })).toContainText(/\d+\.\d MB/);
  const both = await download();
  expect(symbol(both, "heart")).toBe(symbol(regular, "heart"));
  expect(symbol(both, "heart-fill")).toBeTruthy();
  expect(symbol(both, "heart-fill")).not.toBe(symbol(both, "heart"));

  // Fill alone: the icons say fill, and the names the components use are still there.
  await weight("Regular").click();
  await expect(names).toHaveText(["floppy-disk-fill"]);
  await expect(dialog.getByText("It also has the regular icons the components use.")).toBeVisible();
  const fill = await download();
  expect(symbol(fill, "heart-fill")).toBe(symbol(both, "heart-fill"));
  expect(symbol(fill, "trash-2")).toBe(symbol(regular, "trash"));
  expect(fill.length).toBeLessThan(both.length);
  expect(errors).toEqual([]);
});

test("the file for your icons can include the ones the components draw", async ({ page }) => {
  await page.goto("/icons?add=anchor");
  await page.getByRole("button", { name: "Get these icons" }).click();
  await expect(page.getByRole("button", { name: "Remove anchor" })).toBeVisible();
  await page.getByRole("button", { name: "Add them" }).click();
  await expect(page.getByRole("button", { name: "Remove trash" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add them" })).toHaveCount(0);
});

test("tick icons, then download the file or copy lines for your own", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = watchErrors(page);
  await page.goto("/icons");
  const bar = page.getByRole("status", { name: "Your icons" });
  await choose(page);
  await expect(bar).toContainText("0 icons ticked");
  await expect(page.getByRole("button", { name: "Get these icons" })).toBeDisabled();

  // Your own file: its icons are ticked, and its drawings are kept as they are.
  const mine = '<svg xmlns="http://www.w3.org/2000/svg">\n<symbol id="ui-i-heart" viewBox="0 0 24 24"><path d="M1 1h2"/></symbol>\n<symbol id="logo" viewBox="0 0 24 24"><path d="M2 2h3"/></symbol>\n</svg>\n';
  await page.getByLabel("Your icon file").setInputFiles({ name: "ui-icons.min.svg", mimeType: "image/svg+xml", buffer: Buffer.from(mine) });
  await expect(bar).toContainText("1 icon ticked");
  await page.getByLabel("Search icons").fill("anchor");
  await page.getByRole("button", { name: "Tick anchor", exact: true }).click();
  await expect(bar).toContainText("2 icons ticked");

  await page.getByRole("button", { name: "Get these icons" }).click();
  await page.getByRole("button", { name: "Copy Lines to paste" }).click();
  const lines = await page.evaluate(() => navigator.clipboard.readText());
  expect(lines).toContain('<symbol id="ui-i-anchor"');
  expect(lines).not.toContain("ui-i-heart");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download ui-icons.min.svg" }).click()]);
  expect(file.suggestedFilename()).toBe("ui-icons.min.svg");
  const text = readFileSync((await file.path())!, "utf8");
  for (const part of ['id="ui-i-anchor"', 'id="ui-i-heart" viewBox="0 0 24 24"><path d="M1 1h2"/>', 'id="logo"', "Phosphor"]) expect(text).toContain(part);

  await page.getByRole("button", { name: "Remove heart" }).click();
  await expect(page.getByText("You unticked an icon your file has.")).toBeVisible();
  await page.getByRole("button", { name: "Next: use it" }).click();
  await expect(page.getByText('<x-pt.icon name="floppy-disk" size="24" color="primary" />')).toBeVisible();

  // The next visit opens as the plain library. The ticks are still there when you choose again.
  await page.reload();
  await choose(page);
  await expect(bar).toContainText("1 icon ticked");
  expect(errors).toEqual([]);
});

test("a link can tick icons, and size takes any number", async ({ page }) => {
  const bar = page.getByRole("status", { name: "Your icons" });
  await page.goto("/icons?add=anchor,not-an-icon#anchor");
  await expect(bar).toContainText("1 icon ticked");
  await expect(page).toHaveURL(/\/icons#anchor$/);

  await page.getByLabel("Any size in pixels").fill("37");
  const code = page.getByRole("complementary", { name: "Icon: anchor" }).locator("pre code").first();
  await expect(code).toHaveText('<x-pt.icon name="anchor" size="37" />');
  await page.reload();
  await expect(page.getByLabel("Any size in pixels")).toHaveValue("37");
  await expect(code).toHaveText('<x-pt.icon name="anchor" size="37" />');
});

test.describe("a page of your own", () => {
  // The site's offline worker would answer for the test page.
  test.use({ serviceWorkers: "block" });

  test("the downloaded file draws on a page, whatever stroke the page sets", async ({ page }) => {
    await page.goto("/icons?add=floppy-disk");
    await page.getByRole("button", { name: "Get these icons" }).click();
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download ui-icons.min.svg" }).click()]);
    const sprite = readFileSync((await file.path())!, "utf8");

    const icon = (stroke: number) =>
      `<svg id="s${stroke}" width="64" height="64" fill="none" stroke="#000" stroke-width="${stroke}" style="display:block"><use href="/probe-icons.svg#ui-i-floppy-disk"></use></svg>`;
    await page.route("**/probe-icons.svg", (r) => r.fulfill({ contentType: "image/svg+xml", body: sprite }));
    await page.route("**/probe.html", (r) => r.fulfill({ contentType: "text/html", body: `<body style="background:#fff">${icon(1)}${icon(3)}</body>` }));
    await page.goto("/probe.html");
    const ink = async (stroke: number) => {
      const shot = (await page.locator(`#s${stroke}`).screenshot()).toString("base64");
      return page.evaluate(async (data) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d")!;
        c.drawImage(img, 0, 0);
        const px = c.getImageData(0, 0, img.width, img.height).data;
        let dark = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] < 128) dark++;
        return dark;
      }, shot);
    };
    await expect.poll(() => ink(1)).toBeGreaterThan(100);
    // The symbol has its own fill and no stroke, so the page's stroke changes nothing.
    expect(await ink(3)).toBe(await ink(1));
  });
});

test.describe("Phosphor icons", () => {
  test("weights, and nothing of Lucide is downloaded", async ({ page }) => {
    const errors = watchErrors(page);
    const requests: string[] = [];
    page.on("request", (r) => /\/(phosphor|lucide)\//.test(r.url()) && requests.push(r.url()));
    await page.goto("/icons");
    const weights = page.getByRole("group", { name: "Icon weight" });
    await expect(weights.getByRole("button")).toHaveText(["Thin", "Light", "Regular", "Bold", "Fill", "Duotone"]);
    await expect(page.getByRole("group", { name: "Stroke width" })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Icon set" })).toHaveCount(0);
    await expect(page.getByText(/^1,512 icons$/).last()).toBeVisible();
    // Only the names and the one weight were fetched.
    expect(requests.map((u) => u.split("/").pop()).sort()).toEqual(["phosphor-2.1.1-regular.json", "phosphor-2.1.1.json"]);

    // The everyday word finds the icon, and the weight is part of its name.
    await page.getByLabel("Search icons").fill("save");
    await page.locator('button[title="floppy-disk"]').click();
    const panel = page.getByRole("complementary", { name: "Icon: floppy-disk" });
    await expect(panel.locator("pre code").first()).toHaveText('<x-pt.icon name="floppy-disk" />');
    await weights.getByRole("button", { name: "Fill" }).click();
    await expect(page.getByRole("complementary", { name: "Icon: floppy-disk-fill" }).locator("pre code").first()).toHaveText('<x-pt.icon name="floppy-disk-fill" />');
    await expect(page.getByText("20px · fill weight")).toBeVisible();

    // Remembered.
    await page.reload();
    await expect(weights.getByRole("button", { name: "Fill" })).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);
  });

  test("the address takes a new weight at once, so a reload while it loads keeps it", async ({ page }) => {
    // The weight's icons are slow. A reload before they arrive must not go back to the old weight.
    await page.route("**/phosphor-2.1.1-fill.json", async (route) => {
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue().catch(() => {});
    });
    await page.goto("/icons#floppy-disk");
    const weights = page.getByRole("group", { name: "Icon weight" });
    await expect(page.getByRole("complementary", { name: "Icon: floppy-disk" })).toBeVisible();
    await weights.getByRole("button", { name: "Fill" }).click();
    await expect.poll(() => page.evaluate(() => location.hash), { timeout: 1500 }).toBe("#floppy-disk-fill");
    await page.reload();
    await expect(weights.getByRole("button", { name: "Fill" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("complementary", { name: "Icon: floppy-disk-fill" })).toBeVisible();
  });

  test("an older Lucide name still finds its icon", async ({ page }) => {
    await page.goto("/icons#trash-2");
    await expect(page.getByRole("complementary", { name: "Icon: trash" })).toBeVisible();
    // The address you were given keeps working as it is.
    await expect(page).toHaveURL(/#trash-2$/);
    await page.getByLabel("Search icons").fill("trash-2");
    await expect(page.locator('button[title="trash"]')).toBeVisible();
  });

  test("a link to a Phosphor icon opens it in its weight", async ({ page }) => {
    await page.goto("/icons#heart-bold");
    await expect(page.getByRole("complementary", { name: "Icon: heart-bold" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Icon weight" }).getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
  });

  test.describe("a page of your own", () => {
    test.use({ serviceWorkers: "block" });

    test("a ticked Phosphor icon is in the downloaded file, and draws filled with no stroke", async ({ page }) => {
      await page.goto("/icons#heart-fill");
      await choose(page);
      await page.getByRole("button", { name: "Tick it" }).click();
      await page.getByRole("button", { name: "Get these icons" }).click();
      const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download ui-icons.min.svg" }).click()]);
      const sprite = readFileSync((await file.path())!, "utf8");
      expect(sprite).toContain('id="ui-i-heart-fill" viewBox="0 0 256 256" fill="currentColor" stroke="none"');
      expect(sprite).toContain("Phosphor");

      // x-pt.icon's outer <svg> carries a stroke. The symbol's own fill and no-stroke win.
      const icon = (stroke: number) =>
        `<svg id="s${stroke}" width="64" height="64" fill="none" stroke="#000" stroke-width="${stroke}" style="display:block"><use href="/probe-icons.svg#ui-i-heart-fill"></use></svg>`;
      await page.route("**/probe-icons.svg", (r) => r.fulfill({ contentType: "image/svg+xml", body: sprite }));
      await page.route("**/probe.html", (r) => r.fulfill({ contentType: "text/html", body: `<body style="background:#fff">${icon(1)}${icon(6)}</body>` }));
      await page.goto("/probe.html");
      const ink = async (stroke: number) => {
        const shot = (await page.locator(`#s${stroke}`).screenshot()).toString("base64");
        return page.evaluate(async (data) => {
          const img = new Image();
          img.src = `data:image/png;base64,${data}`;
          await img.decode();
          const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d")!;
          c.drawImage(img, 0, 0);
          const px = c.getImageData(0, 0, img.width, img.height).data;
          let dark = 0;
          for (let i = 0; i < px.length; i += 4) if (px[i] < 128) dark++;
          return dark;
        }, shot);
      };
      // A filled heart covers well over a third of its box, and the stroke setting changes nothing.
      await expect.poll(() => ink(1)).toBeGreaterThan(64 * 64 * 0.3);
      expect(await ink(6)).toBe(await ink(1));
    });
  });
});

test("your own colour comes from the site's colour picker", async ({ page }) => {
  await page.goto("/icons#anchor");
  await page.getByRole("button", { name: "Your own colour" }).click();
  const picker = page.getByRole("dialog", { name: "Your own colour" });
  await picker.getByLabel("Hex code").fill("#ff0000");
  const code = page.getByRole("complementary", { name: "Icon: anchor" }).locator("pre code").first();
  await expect(code).toHaveText('<x-pt.icon name="anchor" color="#ff0000" />');
  await expect(page.locator('input[type="color"]')).toHaveCount(0);
});
