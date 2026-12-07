import { expect, test, type Page } from "@playwright/test";
import { UI_COMPONENTS, type GroupId } from "../src/lib/ui-theme/components";
import { uiCss } from "../src/lib/ui-theme/css";
import { includedComponents } from "../src/lib/ui-theme/parts";
import { DEFAULT_UI } from "../src/lib/ui-theme/settings";

/**
 * A ui.css with components left out must draw the rest exactly like the full file. For a few choices of
 * what to keep, every example whose classes the smaller file still defines goes on one Bootstrap page.
 * Every computed style (and ::before and ::after) is read with the full file, then with the smaller one.
 */
const classesIn = (css: string) => new Set([...css.matchAll(/\.(ui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1]));
const FULL = uiCss(DEFAULT_UI);
const FULL_CLASSES = classesIn(FULL);

type Snap = { key: string; props: Record<string, string> };

async function snapshot(page: Page): Promise<Snap[]> {
  return page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a instanceof CSSTransition) a.finish();
      else a.cancel();
    }
    const out: { key: string; props: Record<string, string> }[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        if (pseudo && getComputedStyle(el, pseudo).content === "none") continue;
        const cs = getComputedStyle(el, pseudo);
        const props: Record<string, string> = {};
        for (let i = 0; i < cs.length; i++) props[cs[i]] = cs.getPropertyValue(cs[i]);
        out.push({ key: `${el.closest("[data-ex]")?.getAttribute("data-ex")} ${el.tagName}${el.className ? "." + String(el.className).split(" ")[0] : ""}${pseudo ?? ""}`, props });
      }
    }
    return out;
  });
}

/** What differs. Variables the smaller file doesn't set at all (the chart colours, say) are fine; a different value is not. */
function differences(mode: string, full: Snap[], part: Snap[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < full.length; i++) {
    const a = full[i].props;
    const b = part[i].props;
    const names = new Set([...Object.keys(a), ...Object.keys(b)]);
    const bad = [...names].filter((n) => (n.startsWith("--") ? n in b && a[n] !== b[n] : a[n] !== b[n]));
    if (bad.length) out.push(`${mode} ${full[i].key}: ${bad.slice(0, 3).map((n) => `${n} ${a[n]} vs ${b[n]}`).join(", ")}`);
    if (out.length > 5) break;
  }
  return out;
}

async function compare(page: Page, keep: (c: { id: string; group: GroupId }) => boolean) {
  const leaveOut = UI_COMPONENTS.filter((c) => !keep(c)).map((c) => c.id);
  expect(leaveOut.length).toBeGreaterThan(0);
  const partial = uiCss({ ...DEFAULT_UI, leaveOut });
  const have = classesIn(partial);
  // The examples of what is kept, as long as the smaller file still has every class they use.
  const kept = includedComponents(leaveOut);
  const examples = UI_COMPONENTS.filter((c) => kept.has(c.id)).flatMap((c) =>
    c.examples
      .filter((e) => [...e.html.matchAll(/(?<![\w-])(ui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1]).filter((t) => FULL_CLASSES.has(t)).every((t) => have.has(t)))
      .map((e) => `<div data-ex="${c.id}/${e.id}">${e.html}</div>`),
  );
  expect(examples.length).toBeGreaterThan(3);
  expect(partial.length).toBeLessThan(FULL.length);
  await page.goto("/ui.css");
  await page.setContent(
    `<!doctype html><html data-bs-theme="light"><head><link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css"><style id="u"></style></head><body style="width:900px">${examples.join("\n")}</body></html>`,
    { waitUntil: "load" },
  );
  const diffs: string[] = [];
  for (const mode of ["light", "dark"]) {
    await page.evaluate(([css, m]) => { document.documentElement.dataset.bsTheme = m; document.getElementById("u")!.textContent = css; }, [FULL, mode]);
    const a = await snapshot(page);
    await page.evaluate((css) => { document.getElementById("u")!.textContent = css; }, partial);
    const b = await snapshot(page);
    expect(b.length).toBe(a.length);
    diffs.push(...differences(mode, a, b));
  }
  return diffs;
}

test("a file without the charts and data tables draws the rest like the full file", async ({ page }) => {
  test.setTimeout(240_000);
  expect(await compare(page, (c) => c.group !== "charts" && c.group !== "tables" && c.id !== "data-table")).toEqual([]);
});

test("a file with only forms and buttons draws them like the full file", async ({ page }) => {
  test.setTimeout(240_000);
  expect(await compare(page, (c) => c.group === "forms" || c.id === "button")).toEqual([]);
});

test("a file with only navigation and feedback draws them like the full file", async ({ page }) => {
  test.setTimeout(240_000);
  expect(await compare(page, (c) => c.group === "navigation" || c.group === "feedback")).toEqual([]);
});
