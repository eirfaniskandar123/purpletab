// Capture the screenshots the README and docs use.
// Usage: build the site, start it on port 3100 (npm run build && npm run start -- -p 3100), then:
//   node e2e/screenshots.mjs docs/screenshots
// Files are named as the README expects (home.png, mega-menu.png, tool.png, theme-builder.png, ...).
// The Icon Refactor shots go to docs/icon-refactor/screenshots, or to ICON_OUT if it is set.
import { chromium } from "@playwright/test";
import UPNG from "upng-js";

const out = process.argv[2] || "screenshots";
const iconOut = process.env.ICON_OUT || "docs/icon-refactor/screenshots";
const base = process.env.BASE_URL || "http://localhost:3100";

function photo(w, h) {
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      rgba[i] = 40 + (x / w) * 120;
      rgba[i + 1] = 30 + (y / h) * 90;
      rgba[i + 2] = 120 + ((x + y) / (w + h)) * 135;
      rgba[i + 3] = 255;
    }
  return Buffer.from(UPNG.encode([rgba.buffer], w, h, 0));
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
// Wait for entrance animations (page, cards, menus) to finish so shots show the settled state.
const settle = () =>
  page.evaluate(() =>
    Promise.all(
      document.getAnimations()
        .filter((x) => x.effect?.getTiming().iterations !== Infinity && !(x.timeline && !(x.timeline instanceof DocumentTimeline)))
        .map((x) => x.finished.catch(() => {})),
    ),
  );
const size = (width, height) => page.setViewportSize({ width, height });
const shot = async (name, { full = false, dir = out } = {}) => {
  await settle();
  await page.waitForTimeout(150);
  return page.screenshot({ path: `${dir}/${name}.png`, fullPage: full });
};
const step = (name) => page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: new RegExp(`${name}$`) }).click();

// Home, and the Tools menu.
await size(1440, 900);
await page.goto(base + "/");
await shot("home");
await size(1440, 960);
await page.getByRole("banner").getByRole("button", { name: "Tools", exact: true }).hover();
await page.waitForTimeout(400);
await shot("mega-menu");
await page.mouse.move(700, 900);

// A tool, and its result.
await page.goto(base + "/compress-image");
await page
  .locator('input[type="file"]')
  .first()
  .setInputFiles([
    { name: "sunset.png", mimeType: "image/png", buffer: photo(1600, 1000) },
    { name: "team.png", mimeType: "image/png", buffer: photo(1200, 900) },
    { name: "product.png", mimeType: "image/png", buffer: photo(900, 900) },
  ]);
await page.waitForTimeout(600);
await shot("tool");
await page.getByRole("button", { name: "Compress 3 images" }).click();
await page.getByRole("heading", { name: /^Done\./ }).waitFor({ timeout: 30000 });
await page.waitForTimeout(400);
await shot("result", { full: true });

// Components, and one component page.
await size(1440, 900);
await page.goto(base + "/components");
await page.waitForTimeout(500);
await shot("components");
await page.goto(base + "/components/data-table");
await page.waitForTimeout(1200);
await shot("component-page");

// Theme Builder: the Colour step, and Check my page.
await size(1280, 820);
await page.goto(base + "/theme-builder");
await page.getByRole("group", { name: "Start from" }).getByRole("button", { name: /^Pick a theme/ }).click();
await step("Colour");
await page.waitForTimeout(800);
await shot("theme-builder");
await page.goto(base + "/theme-builder");
await page.getByRole("group", { name: "Start from" }).getByRole("button", { name: /^Check my page/ }).click();
await page.getByRole("button", { name: "Try an example page" }).click();
await page.getByTestId("check-summary").waitFor();
await size(1280, 1100);
await shot("theme-builder-check");

// Phone.
await size(390, 844);
await page.goto(base + "/");
await page.getByRole("button", { name: "Open menu" }).click();
await page.waitForTimeout(300);
await shot("phone-menu");

// Icon Refactor, one shot for each step.
await size(1440, 960);
await page.goto(base + "/icon-refactor");
await shot("1-upload", { dir: iconOut });
await page.getByRole("button", { name: /Try a sample logo/ }).click();
await page.getByRole("button", { name: "Next →" }).click();
await page.waitForTimeout(500);
await shot("2-placement", { dir: iconOut });
await page.getByRole("button", { name: "Next →" }).click();
await page.waitForTimeout(500);
await shot("3-edit", { dir: iconOut });
await page.getByRole("button", { name: "Next →" }).click();
await page.waitForTimeout(500);
await shot("4-export", { dir: iconOut });

await browser.close();
console.log("saved to", out, "and", iconOut);
