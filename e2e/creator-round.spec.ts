import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { pick, png, pngWithBox, readPng, watchErrors } from "./helpers";

const saved = async (page: Page, click: () => Promise<unknown>) => {
  const [d] = await Promise.all([page.waitForEvent("download", { timeout: 45_000 }), click()]);
  return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
};
/** Width and height from a JPG's own header. */
const jpgSize = (b: Buffer) => {
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  throw new Error("no size");
};

// ---------- Feed planner ----------

const COLOURS: Record<string, number[]> = { red: [200, 30, 30], green: [30, 160, 60], blue: [40, 60, 200] };
const photo = (name: string, w = 400, h = 500) => pngWithBox(`${name}.png`, w, h, COLOURS[name], COLOURS[name]);
const tiles = (page: Page) => page.getByRole("group", { name: "Posts", exact: true }).getByRole("button");
const captions = (page: Page) => tiles(page).evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")!.split(": ")[1] ?? ""));
const add = async (page: Page, names: string[]) => {
  await expect(page.getByRole("button", { name: "Add photos" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles(names.map((n) => photo(n)));
  await expect(tiles(page)).toHaveCount(names.length);
  for (let i = 0; i < names.length; i++) {
    await tiles(page).nth(i).click();
    await page.getByLabel("Caption", { exact: true }).fill(names[i]);
  }
  await expect.poll(() => captions(page)).toEqual(names);
};
/** What the browser has stored: captions in order, and how many photos. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ captions: string[]; pics: number }>((ok, no) => {
        const r = indexedDB.open("localtab-feed");
        r.onerror = () => no(r.error);
        r.onsuccess = () => {
          const t = r.result.transaction(["plan", "pics"]);
          const plan = t.objectStore("plan").get("plan");
          const pics = t.objectStore("pics").count();
          t.oncomplete = () => {
            r.result.close();
            ok({ captions: (plan.result?.posts ?? []).map((p: { caption: string }) => p.caption), pics: pics.result });
          };
        };
      }),
  );

test("Feed planner: a plan is still there after a reload, and gone after it's deleted", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/feed-planner");
  await expect(tiles(page)).toHaveCount(12);
  await expect(page.getByText("This is a sample")).toBeVisible();
  // The sample is never kept.
  await page.waitForTimeout(600);
  expect(await stored(page)).toEqual({ captions: [], pics: 0 });

  await add(page, ["red", "green", "blue"]);
  await expect(page.getByText("This is a sample")).toHaveCount(0);
  // Going to another page straight after typing must not lose the last words.
  await page.getByLabel("Caption", { exact: true }).fill("blue, last words");
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Creator tools" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Creator tools" })).toBeVisible();
  await expect.poll(() => stored(page)).toEqual({ captions: ["red", "green", "blue, last words"], pics: 3 });
  await page.goto("/feed-planner");
  await expect(tiles(page)).toHaveCount(3);
  expect(await captions(page)).toEqual(["red", "green", "blue, last words"]);
  await page.reload();
  await expect(tiles(page)).toHaveCount(3);
  await expect(tiles(page).nth(0).locator("img")).toHaveJSProperty("complete", true);

  // Taking a post out drops its photo from the store. Undo brings both back.
  await tiles(page).nth(1).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(() => stored(page)).toEqual({ captions: ["red", "blue, last words"], pics: 2 });
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => stored(page)).toEqual({ captions: ["red", "green", "blue, last words"], pics: 3 });

  // Undo puts back that post only. What was done since then stays.
  await tiles(page).nth(1).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Add an empty spot" }).click();
  await page.getByLabel("Idea").fill("new idea");
  await tiles(page).filter({ has: page.locator("img") }).last().click();
  await page.getByRole("switch", { name: "Already posted" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => stored(page)).toEqual({ captions: ["new idea", "green", "red", "blue, last words"], pics: 3 });
  await expect(tiles(page).nth(3)).toHaveAttribute("aria-label", /^Posted/);
  await expect(tiles(page).nth(2)).toHaveAttribute("aria-label", /^Post 1,/);
  await tiles(page).nth(0).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(tiles(page)).toHaveCount(3);

  await page.getByRole("button", { name: "Delete this plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Keep it" }).click();
  await expect(tiles(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Delete this plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Your plan is deleted from this browser.")).toBeVisible();
  await expect.poll(() => stored(page)).toEqual({ captions: [], pics: 0 });
  await page.reload();
  await expect(page.getByText("Drop your photos here")).toBeVisible();
  await expect(tiles(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(tiles(page)).toHaveCount(12);
  expect(errors).toEqual([]);
});

test.describe("Feed planner on a set day", () => {
  test.use({ timezoneId: "Asia/Kuala_Lumpur", locale: "en-GB" });

  test("the download is in posting order, and the calendar has the right days", async ({ page }) => {
    const errors = watchErrors(page);
    // A Tuesday.
    await page.clock.setFixedTime(new Date("2026-12-22T03:00:00Z"));
    await page.goto("/feed-planner");
    await add(page, ["red", "green", "blue"]);
    // The last in the grid goes up first: Wednesday, Friday, then Monday.
    await expect(tiles(page).nth(2)).toHaveAttribute("aria-label", /^Post 1, Wed 23 Dec/);
    await expect(tiles(page).nth(0)).toHaveAttribute("aria-label", /^Post 3, Mon 28 Dec/);

    const zip = await saved(page, () => page.getByRole("button", { name: "Download 3 posts" }).click());
    expect(zip.name).toBe("posts.zip");
    const files = await JSZip.loadAsync(zip.data);
    expect(Object.keys(files.files).sort()).toEqual(["01-blue.png", "02-green.png", "03-red.png", "captions.txt"]);
    // The photos are the ones that went in, byte for byte.
    expect(Buffer.compare(await files.file("01-blue.png")!.async("nodebuffer"), photo("blue").buffer)).toBe(0);
    const text = await files.file("captions.txt")!.async("string");
    expect(text.indexOf("01-blue.png")).toBeGreaterThan(-1);
    expect(text.indexOf("01-blue.png")).toBeLessThan(text.indexOf("02-green.png"));
    expect(text).toContain("23 Dec 2026, 18:00");

    const ics = await saved(page, () => page.getByRole("button", { name: "Add the days to your calendar" }).click());
    expect(ics.name).toBe("posting-days.ics");
    const cal = ics.data.toString();
    expect(cal.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    // 6 PM in Kuala Lumpur, whichever way the file writes it.
    expect([...cal.matchAll(/DTSTART[^:]*:(\S+)/g)].map((m) => m[1])).toEqual(cal.includes("TZID") ? ["20261223T180000", "20261225T180000", "20261228T180000"] : ["20261223T100000Z", "20261225T100000Z", "20261228T100000Z"]);

    const grid = await saved(page, () => page.getByRole("button", { name: "Save the grid as a picture" }).click());
    const img = readPng(grid.data);
    expect(img.width).toBe(1080);
    const at = (x: number) => [...img.rgba.slice((200 * 1080 + x) * 4, (200 * 1080 + x) * 4 + 3)];
    for (const [i, name] of ["red", "green", "blue"].entries()) at(180 + i * 360).forEach((v, k) => expect(Math.abs(v - COLOURS[name][k])).toBeLessThan(12));

    // A post that's up leaves the plan, and the days close up.
    await tiles(page).nth(2).click();
    await page.getByRole("switch", { name: "Already posted" }).click();
    await expect(tiles(page).nth(2)).toHaveAttribute("aria-label", /^Posted/);
    await expect(tiles(page).nth(1)).toHaveAttribute("aria-label", /^Post 1, Wed 23 Dec/);
    await expect(page.getByRole("button", { name: "Download 2 posts" })).toBeVisible();
    // The last posting day stays on.
    for (const d of ["Monday", "Wednesday", "Friday"]) await page.getByRole("button", { name: d, exact: true }).click();
    await expect(page.getByRole("button", { name: "Friday", exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);
  });
});

test("Feed planner: dragging with the mouse moves a post, and planned posts don't mix with posted ones", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/feed-planner");
  await add(page, ["red", "green", "blue"]);
  const drag = async (from: number, to: number) => {
    const [a, b] = [(await tiles(page).nth(from).boundingBox())!, (await tiles(page).nth(to).boundingBox())!];
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.mouse.up();
  };
  await tiles(page).nth(0).scrollIntoViewIfNeeded();
  await drag(0, 2);
  expect(await captions(page)).toEqual(["green", "blue", "red"]);
  await expect.poll(async () => (await stored(page)).captions).toEqual(["green", "blue", "red"]);
  await drag(2, 0);
  expect(await captions(page)).toEqual(["red", "green", "blue"]);

  await tiles(page).nth(2).click();
  await page.getByRole("switch", { name: "Already posted" }).click();
  await drag(0, 2);
  expect(await captions(page)).toEqual(["green", "red", "blue"]);
  // The keys do the same.
  await page.getByRole("button", { name: "Move left" }).click();
  expect(await captions(page)).toEqual(["red", "green", "blue"]);
  expect(errors).toEqual([]);
});

test.describe("Feed planner on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("press and hold moves a post, and a swipe scrolls the page", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/feed-planner");
    await add(page, ["red", "green", "blue"]);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const centre = async (i: number) => {
      const b = (await tiles(page).nth(i).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const middle = () => tiles(page).nth(0).evaluate((el) => el.scrollIntoView({ block: "center" }));

    await middle();
    let a = await centre(0);
    let top = await page.evaluate(() => scrollY);
    await touch("touchStart", a.x, a.y);
    for (let k = 1; k <= 6; k++) {
      await touch("touchMove", a.x, a.y - k * 25);
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(150);
    await touch("touchEnd");
    expect(Math.abs((await page.evaluate(() => scrollY)) - top)).toBeGreaterThan(60);
    expect(await captions(page)).toEqual(["red", "green", "blue"]);

    await page.waitForTimeout(400);
    await middle();
    a = await centre(0);
    const b = await centre(2);
    top = await page.evaluate(() => scrollY);
    await touch("touchStart", a.x, a.y);
    await page.waitForTimeout(500);
    // Down a little as well, which would scroll the page if the hold didn't stop it.
    for (let k = 1; k <= 10; k++) {
      await touch("touchMove", a.x + ((b.x - a.x) * k) / 10, a.y + k * 3);
      await page.waitForTimeout(30);
    }
    await touch("touchEnd");
    await expect.poll(() => captions(page)).toEqual(["green", "blue", "red"]);
    expect(await page.evaluate(() => scrollY)).toBe(top);
    expect(errors).toEqual([]);
  });
});

// ---------- Carousel maker ----------

test("Carousel: pictures and PDF have the right size and count, and text keeps photos with their slide", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/carousel-maker");
  const zip = await saved(page, () => page.getByRole("button", { name: "Download 7 pictures" }).click());
  const files = await JSZip.loadAsync(zip.data);
  expect(Object.keys(files.files)).toEqual(Array.from({ length: 7 }, (_, i) => `slide-0${i + 1}.png`));
  const one = readPng(await files.file("slide-01.png")!.async("nodebuffer"));
  expect([one.width, one.height]).toEqual([1080, 1350]);

  // The photo slide is the fourth. Two new slides go in front of it, as text.
  await page.getByRole("button", { name: "Slide 4: Give it room" }).click();
  await page.locator('input[type="file"]').first().setInputFiles(pngWithBox("p.png", 600, 600, COLOURS.blue, COLOURS.blue));
  await page.getByRole("button", { name: "As text" }).click();
  const box = page.getByLabel("All the words");
  await box.fill(`First new slide\n\nSecond\n- one\n- two\n\n${await box.inputValue()}`);
  await expect(page.getByRole("button", { name: "Download 9 pictures" })).toBeVisible();
  await page.getByRole("button", { name: "One slide" }).click();
  await page.getByRole("button", { name: "Slide 6: Give it room" }).click();
  await expect(page.getByRole("combobox", { name: "Kind" })).toContainText("Photo");
  const blue = await page.getByRole("img", { name: "Slide 6: Give it room" }).evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(540, 400, 1, 1).data]);
  expect(blue.slice(0, 3)).toEqual(COLOURS.blue);

  await page.getByRole("button", { name: "One PDF" }).click();
  await page.getByRole("button", { name: "1:1" }).click();
  const pdf = await saved(page, () => page.getByRole("button", { name: "Download PDF" }).click());
  expect(pdf.name).toBe("carousel.pdf");
  const doc = await PDFDocument.load(pdf.data);
  expect(doc.getPageCount()).toBe(9);
  expect(doc.getPage(0).getSize()).toEqual({ width: 1080, height: 1080 });
  expect(errors).toEqual([]);
});

// ---------- Thumbnail maker ----------

test("Thumbnail: versions, sizes, and moving things with the mouse and the keys", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/thumbnail-maker");
  const zip = await saved(page, () => page.getByRole("button", { name: "Download all 3" }).click());
  const files = await JSZip.loadAsync(zip.data);
  expect(Object.keys(files.files)).toEqual(["thumbnail-a.jpg", "thumbnail-b.jpg", "thumbnail-c.jpg"]);
  expect(jpgSize(await files.file("thumbnail-a.jpg")!.async("nodebuffer"))).toEqual([1280, 720]);

  const stage = page.getByRole("application");
  const look = () => stage.evaluate((c: HTMLCanvasElement) => c.toDataURL("image/jpeg", 0.3));
  const reset = page.getByRole("button", { name: "Reset places" });
  const start = await look();
  await expect(reset).toBeDisabled();
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  await expect(reset).toBeEnabled();
  const keyed = await look();
  expect(keyed).not.toBe(start);
  await reset.click();
  expect(await look()).toBe(start);
  const b = (await stage.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.6, { steps: 5 });
  await page.mouse.up();
  await expect(reset).toBeEnabled();
  expect(await look()).not.toBe(start);

  // Words for the check to complain about.
  await page.getByLabel("Words on the picture").fill("This is a very long line of words that nobody can read when the picture is small");
  await expect(page.getByText("Quick to read")).toHaveCount(0);
  await expect(page.getByText(/^17 words/)).toBeVisible();

  await page.getByRole("button", { name: "Remove C" }).or(page.getByRole("button", { name: "Remove A" })).click();
  await page.getByRole("button", { name: /^Remove / }).click();
  await pick(page, "Picture size", "3840");
  const big = await saved(page, () => page.getByRole("button", { name: "Download", exact: true }).click());
  expect(big.name).toBe("thumbnail.jpg");
  expect(jpgSize(big.data)).toEqual([3840, 2160]);
  expect(errors).toEqual([]);
});

test("Thumbnail: the AI cuts the subject out of a photo", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await page.goto("/thumbnail-maker");
  await expect(page.getByText("Quick to read")).toBeVisible();
  // Only big words, so no version needs a cut-out yet.
  await page.getByRole("button", { name: "Remove A" }).click();
  await page.getByRole("button", { name: "Version B" }).click();
  await page.getByRole("button", { name: "Remove B" }).click();
  await page.getByRole("button", { name: "Big words" }).click();
  // A round head and shoulders on a pale wall.
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [900, 900];
    const x = c.getContext("2d")!;
    const wall = x.createLinearGradient(0, 0, 900, 900);
    wall.addColorStop(0, "#dfe6ea");
    wall.addColorStop(1, "#b9c4cb");
    x.fillStyle = wall;
    x.fillRect(0, 0, 900, 900);
    x.fillStyle = "#b3202a";
    x.beginPath();
    x.ellipse(450, 900, 270, 330, 0, 0, 7);
    x.fill();
    x.fillStyle = "#8a5a3c";
    x.beginPath();
    x.arc(450, 400, 170, 0, 7);
    x.fill();
    return c.toDataURL("image/png").split(",")[1];
  });
  // Drop it, because this layout has no photo button.
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], "me.png", { type: "image/png" }));
    document.querySelector("main")!.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, data);
  await page.waitForTimeout(1500);
  // Going to a layout with a photo starts the cut-out, and a file that can't be used doesn't stop it.
  await page.getByRole("button", { name: "Words and photo" }).click();
  await expect(page.getByText(/Getting the AI ready|Cutting out the person/)).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert").filter({ hasText: "fake.png" })).toBeVisible();
  const wallGone = () =>
    page.getByRole("application").evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext("2d")!.getImageData(700, 0, 580, 720).data;
      let [wall, red] = [0, 0];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 180 && d[i] < 230 && d[i + 1] > 190 && d[i + 1] < 235 && d[i + 2] > 198 && d[i + 2] < 240) wall++;
        if (d[i] > 160 && d[i + 1] < 60 && d[i + 2] < 70) red++;
      }
      return wall < 4000 && red > 10_000;
    });
  await expect.poll(wallGone, { timeout: 120_000 }).toBe(true);
  await expect(page.getByText(/Nothing stood out|couldn't start/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Feed planner: a file that only looks like a picture is turned away", async ({ page }) => {
  await page.goto("/feed-planner");
  await expect(tiles(page)).toHaveCount(12);
  // Not a picture, whatever its name says.
  await page.locator('input[type="file"]').first().setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert").filter({ hasText: "fake.png" })).toBeVisible();
  await expect(tiles(page)).toHaveCount(12);
  await page.locator('input[type="file"]').first().setInputFiles([png("a.png")]);
  await expect(tiles(page)).toHaveCount(1);
});
