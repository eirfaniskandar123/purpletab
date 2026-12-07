import { expect, test, type Page } from "@playwright/test";
import { UI_COMPONENTS } from "../src/lib/ui-theme/components";
import { uiCss } from "../src/lib/ui-theme/css";
import { minifyCss } from "../src/lib/ui-theme/minify";
import { DEFAULT_UI, cleanSettings, type UiSettings } from "../src/lib/ui-theme/settings";

/**
 * ui.min.css must draw exactly like ui.css. Put every component example on one Bootstrap page, read every
 * computed style of every element (and its ::before and ::after) with the full file, swap in the
 * minified file and read them again.
 */
const EXAMPLES = UI_COMPONENTS.flatMap((c) => c.examples.map((e) => `<div data-ex="${c.id}/${e.id}">${e.html}</div>`)).join("\n");

async function snapshot(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    // Let transitions that the swap started run to their end, and stop animations, so both reads see the same moment.
    for (const a of document.getAnimations()) {
      if (a instanceof CSSTransition) a.finish();
      else a.cancel();
    }
    const out: string[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        if (pseudo && getComputedStyle(el, pseudo).content === "none") continue;
        const cs = getComputedStyle(el, pseudo);
        const parts: string[] = [];
        // A custom property keeps the white space it was written with. That doesn't change what it does, so
        // compare it without the spaces around commas and brackets.
        for (let i = 0; i < cs.length; i++) {
          const v = cs.getPropertyValue(cs[i]);
          parts.push(`${cs[i]}:${cs[i].startsWith("--") ? v.replace(/\s*([,()])\s*/g, "$1").trim() : v}`);
        }
        out.push(`${el.closest("[data-ex]")?.getAttribute("data-ex")} ${el.tagName}${el.className ? "." + String(el.className).split(" ")[0] : ""}${pseudo ?? ""} | ${parts.join(";")}`);
      }
    }
    return out;
  });
}

async function compare(page: Page, s: UiSettings): Promise<string[]> {
  const full = uiCss(s);
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html data-bs-theme="light"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><style id="u"></style></head><body style="width:900px">${EXAMPLES}</body></html>`,
    { waitUntil: "load" },
  );
  const diffs: string[] = [];
  for (const mode of ["light", "dark"]) {
    await page.evaluate(([css, m]) => { document.documentElement.dataset.bsTheme = m; document.getElementById("u")!.textContent = css; }, [full, mode]);
    const a = await snapshot(page);
    await page.evaluate((css) => { document.getElementById("u")!.textContent = css; }, minifyCss(full));
    const b = await snapshot(page);
    expect(b.length).toBe(a.length);
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      const pa = a[i].split(" | ")[1].split(";");
      const pb = b[i].split(" | ")[1].split(";");
      diffs.push(`${mode} ${a[i].split(" | ")[0]}: ${pa.filter((x, j) => x !== pb[j]).slice(0, 3).join(", ")} vs ${pb.filter((x, j) => x !== pa[j]).slice(0, 3).join(", ")}`);
      if (diffs.length > 5) return diffs;
    }
  }
  return diffs;
}

test("ui.min.css draws exactly like ui.css (default theme)", async ({ page }) => {
  test.setTimeout(120_000);
  expect(await compare(page, DEFAULT_UI)).toEqual([]);
});

test("ui.min.css draws exactly like ui.css (a bold, dark-on-device theme)", async ({ page }) => {
  test.setTimeout(120_000);
  const s = cleanSettings({ ...DEFAULT_UI, name: "Bold teal", look: "bold", radius: 4, border: 2, shadow: "offset", dark: "device", base: 15, hover: "strong", press: "deep", motion: "off", colors: { ...DEFAULT_UI.colors, primary: "#0d9488" } });
  expect(await compare(page, s)).toEqual([]);
});
