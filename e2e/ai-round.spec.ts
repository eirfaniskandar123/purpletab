import { readFileSync } from "node:fs";
import { expect as check, type Page, test } from "@playwright/test";
import { ALL_FORMATS, BufferSource, EncodedPacketSink, Input } from "mediabunny";
import { PDFDocument } from "pdf-lib";
import { makePng, png, readPng, watchErrors } from "./helpers";

// Each page starts up to three copies of the AI, so these run one after the other and get plenty of time.
const expect = check.configure({ timeout: 90_000 });
test.setTimeout(240_000);
test.describe.configure({ mode: "default" });

/** Everything a page asks for from another address, ads and visitor counts aside. */
function watchOutside(page: Page) {
  const out: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.hostname !== "localhost" && !/googlesyndication|adtrafficquality|doubleclick|google\.com|cloudflareinsights/.test(u.hostname)) out.push(r.url());
  });
  return out;
}
const drop = (page: Page, files: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0]) => page.locator('input[type="file"]').first().setInputFiles(files);
async function saved(page: Page, button: string) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button, exact: true }).click()]);
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) };
}
const noSideways = async (page: Page) => check(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

/** A page of printed text as a picture. */
async function printed(page: Page, html: string, turn = 0): Promise<Buffer> {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 900, height: 900 });
  await p.setContent(`<body style="margin:0"><div id="a" style="width:860px;height:${turn ? 860 : 420}px;padding:20px;background:#fff;color:#111;font:34px/1.6 Arial,'Liberation Sans',sans-serif"><div style="height:100%;transform:rotate(${turn}deg)">${html}</div></div>`);
  const shot = await p.locator("#a").screenshot();
  await p.close();
  return shot;
}
const LETTER = "<div>Meeting on Friday at the town hall</div><div>Please bring chairs and water</div><div>Sila bawa kerusi dan air</div>";
const box = (page: Page) => page.getByRole("textbox", { name: "The text that was read" });

test("Text from a picture: reads a screenshot and a scanned PDF, and joins them", async ({ page }) => {
  const errors = watchErrors(page);
  const outside = watchOutside(page);
  await page.goto("/text-from-picture");
  const doc = await PDFDocument.create();
  const image = await doc.embedPng(await printed(page, "<div>Second page of the scan</div><div>Nothing here can be selected</div>"));
  doc.addPage([600, 400]).drawImage(image, { x: 20, y: 60, width: 560, height: 290 });
  await drop(page, [
    { name: "letter.png", mimeType: "image/png", buffer: await printed(page, LETTER) },
    { name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) },
  ]);
  await expect(box(page)).toHaveValue("Meeting on Friday at the town hall\nPlease bring chairs and water\nSila bawa kerusi dan air");

  // A word in the picture is found in the text.
  await page.locator("rect[data-word]").nth(2).click();
  await check.poll(() => box(page).evaluate((t: HTMLTextAreaElement) => t.value.slice(t.selectionStart, t.selectionEnd))).toBe("Friday");

  await page.getByRole("radio", { name: "Joined up" }).or(page.getByRole("button", { name: "Joined up" })).first().click();
  await expect(box(page)).toHaveValue(/town hall Please bring/);

  await page.getByRole("group", { name: "Pictures" }).getByRole("button", { name: "scan.pdf" }).click();
  await expect(box(page)).toHaveValue(/Second page of the scan/);
  await page.getByRole("radio", { name: "All 2 pictures" }).or(page.getByRole("button", { name: "All 2 pictures" })).first().click();
  const text = await saved(page, "Download as TXT");
  check(text.name).toBe("text.txt");
  check(text.data.toString()).toMatch(/Meeting on Friday[\s\S]+Second page of the scan/);
  check(errors).toEqual([]);
  check(outside).toEqual([]);
});

test("Text from a picture: reads a picture on its side, and says so when there's no text", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/text-from-picture");
  await drop(page, [
    { name: "side.png", mimeType: "image/png", buffer: await printed(page, LETTER, 90) },
    { name: "circle.png", mimeType: "image/png", buffer: makePng(500, 400) },
  ]);
  await expect(box(page)).toHaveValue(/Meeting on Friday at the town hall/);
  await page.getByRole("button", { name: "circle.png" }).click();
  await expect(page.getByRole("heading", { name: "No printed text found" })).toBeVisible();
  check(errors).toEqual([]);
});

test("Text from a picture: words to check can be put right", async ({ page }) => {
  await page.goto("/text-from-picture");
  await drop(page, "public/samples/notice.jpg");
  await expect(page.getByRole("heading", { name: /^Check (this word|these \d+ words)$/ })).toBeVisible();
  const words = page.getByRole("textbox", { name: "Read as" });
  const count = await words.count();
  await words.first().fill("Putrajaya");
  await page.getByRole("button", { name: "Correct" }).first().click();
  await check(words).toHaveCount(count - 1);
  await check(box(page)).toHaveValue(/Putrajaya/);

  await page.setViewportSize({ width: 390, height: 844 });
  await noSideways(page);
});

test("Upscale image: twice and four times the pixels, and see-through parts stay", async ({ page }) => {
  const errors = watchErrors(page);
  const outside = watchOutside(page);
  await page.goto("/upscale-image");
  await drop(page, [png("logo.png", 120, 90)]);
  await expect(page.getByText("240 × 180 pixels")).toBeVisible();
  const two = await saved(page, "Download");
  check(two.name).toBe("logo-2x.png");
  const a = readPng(two.data);
  check([a.width, a.height]).toEqual([240, 180]);

  await page.getByText("4× larger", { exact: true }).click();
  const four = await saved(page, "Download");
  check(four.name).toBe("logo-4x.png");
  const b = readPng(four.data);
  check([b.width, b.height]).toEqual([480, 360]);
  const at = (x: number, y: number) => [...b.rgba.slice((y * b.width + x) * 4, (y * b.width + x) * 4 + 4)];
  check(at(2, 2)[3]).toBe(0);
  const middle = at(240, 180);
  check(middle[3]).toBe(255);
  // Still purple: more blue than red, more red than green.
  check(middle[2]).toBeGreaterThan(middle[0]);
  check(middle[0]).toBeGreaterThan(middle[1]);
  await page.setViewportSize({ width: 390, height: 844 });
  await noSideways(page);
  check(errors).toEqual([]);
  check(outside).toEqual([]);
});

test("Upscale image: a large picture asks for a part", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/upscale-image");
  await drop(page, [png("wall.png", 2000, 1400)]);
  await expect(page.getByRole("heading", { name: "This picture is already large" })).toBeVisible();
  const frame = page.getByRole("group", { name: /^The part to enlarge/ });
  await frame.focus();
  for (let i = 0; i < 48; i++) await page.keyboard.press("-");
  const said = await page.getByText(/^\d+ × \d+ becomes \d+ × \d+$/).innerText();
  const [w, h, w2, h2] = said.match(/\d+/g)!.map(Number);
  check(w * h).toBeLessThan(80_000);
  check([w2, h2]).toEqual([w * 2, h * 2]);
  await page.getByRole("button", { name: "Enlarge this part" }).click();
  await expect(page.getByText(`${w2} × ${h2} pixels`)).toBeVisible();
  const out = readPng((await saved(page, "Download")).data);
  check([out.width, out.height]).toEqual([w2, h2]);
  await page.getByRole("button", { name: "Choose another part" }).click();
  await expect(page.getByRole("button", { name: "Enlarge this part" })).toBeVisible();
  check(errors).toEqual([]);
});

test("Upscale image: Cancel goes back to the start", async ({ page }) => {
  await page.goto("/upscale-image");
  await drop(page, "public/samples/turtle.jpg");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Try the sample" })).toBeVisible();
});

const open = (data: Buffer) => new Input({ source: new BufferSource(new Uint8Array(data)), formats: ALL_FORMATS });
/** Every packet of the picture, to see whether it was copied as it is. */
async function pictures(data: Buffer): Promise<string[]> {
  const out: string[] = [];
  for await (const p of new EncodedPacketSink((await open(data).getPrimaryVideoTrack())!).packets()) out.push(Buffer.from(p.data).toString("base64"));
  return out;
}

test("Voice cleanup: the gaps get quieter, and the length stays", async ({ page }) => {
  const errors = watchErrors(page);
  const outside = watchOutside(page);
  await page.goto("/voice-cleanup");
  await page.getByRole("button", { name: "Try the sample" }).click();
  await expect(page.getByText("in the gaps between words")).toBeVisible();
  await page.getByText("WAV", { exact: true }).click();
  const clean = await saved(page, "Download");
  check(clean.name).toBe("class-recording-clean.wav");
  // The quietest tenth of a second is the noise on its own.
  const quietest = (b64: string) =>
    page.evaluate(async (b) => {
      const buf = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer);
      const d = buf.getChannelData(0);
      const loud: number[] = [];
      for (let i = 4800; i + 4800 < d.length - 4800; i += 4800) loud.push(Math.sqrt(d.subarray(i, i + 4800).reduce((s, v) => s + v * v, 0) / 4800));
      loud.sort((x, y) => x - y);
      return { quiet: loud[1], top: loud[Math.floor(loud.length * 0.9)], seconds: buf.duration };
    }, b64);
  const was = await quietest(readFileSync("public/samples/voice.m4a").toString("base64"));
  const now = await quietest(clean.data.toString("base64"));
  check(now.quiet).toBeLessThan(was.quiet / 5);
  check(now.top).toBeGreaterThan(was.top / 2);
  check(Math.abs(now.seconds - was.seconds)).toBeLessThan(0.05);
  await page.setViewportSize({ width: 390, height: 844 });
  await noSideways(page);
  check(errors).toEqual([]);
  check(outside).toEqual([]);
});

for (const [file, label] of [["clip.mp4", "MP4 video"], ["clip.webm", "WebM video"]])
  test(`Voice cleanup: ${file} keeps its picture bit for bit`, async ({ page }) => {
    await page.goto("/voice-cleanup");
    await drop(page, `e2e/fixtures/${file}`);
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    const out = await saved(page, "Download");
    check(out.name).toBe(file.replace(".", "-clean."));
    const source = readFileSync(`e2e/fixtures/${file}`);
    check(await pictures(out.data)).toEqual(await pictures(source));
    check(Math.abs((await open(out.data).computeDuration()) - (await open(source).computeDuration()))).toBeLessThan(0.1);
  });

test("Voice cleanup: a video without sound is refused", async ({ page }) => {
  await page.goto("/voice-cleanup");
  await drop(page, "e2e/fixtures/silent.mov");
  await expect(page.getByText("silent.mov has no sound.")).toBeVisible();
});
