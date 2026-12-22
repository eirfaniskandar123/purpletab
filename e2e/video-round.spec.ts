import { readFileSync } from "node:fs";
import { expect as check, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { ALL_FORMATS, BufferSource, EncodedPacketSink, Input } from "mediabunny";
import { pick, readPng, SVG, watchErrors } from "./helpers";

// Reading and saving video is slow work on a busy computer.
const expect = check.configure({ timeout: 30_000 });
test.setTimeout(120_000);
test.describe.configure({ mode: "parallel" });

async function saved(page: Page, button: RegExp | string) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) };
}
const drop = (page: Page, file: string) => page.locator('input[type="file"]').first().setInputFiles(`e2e/fixtures/${file}`);

/** Reads a finished file back: its length, frame size, tracks and pictures a second. */
async function facts(data: Buffer) {
  const input = new Input({ source: new BufferSource(new Uint8Array(data)), formats: ALL_FORMATS });
  const [v, a] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
  return {
    seconds: Math.round((await input.computeDuration()) * 10) / 10,
    size: v && `${await v.getDisplayWidth()}x${await v.getDisplayHeight()}`,
    fps: v && Math.round((await v.computePacketStats()).averagePacketRate),
    video: v && (await v.getCodec()),
    audio: a && (await a.getCodec()),
  };
}
/** Every packet of the sound, to see whether it was copied as it is. */
async function soundBytes(data: Buffer): Promise<string[]> {
  const track = (await new Input({ source: new BufferSource(new Uint8Array(data)), formats: ALL_FORMATS }).getPrimaryAudioTrack())!;
  const out: string[] = [];
  for await (const p of new EncodedPacketSink(track).packets()) out.push(Buffer.from(p.data).toString("base64"));
  return out;
}

type Spot = [t: number, x: number, y: number];
/** The colours of a video at some moments and places (from 0 to 1), as the browser shows them. */
function colours(page: Page, data: Buffer, spots: Spot[]): Promise<number[][]> {
  return page.evaluate(
    async ({ b64, spots }) => {
      const v = document.createElement("video");
      v.muted = true;
      v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "video/mp4" }));
      await new Promise((ok, no) => ((v.onloadeddata = ok), (v.onerror = no)));
      const c = document.createElement("canvas");
      [c.width, c.height] = [v.videoWidth, v.videoHeight];
      const x = c.getContext("2d", { willReadFrequently: true })!;
      const out: number[][] = [];
      for (const [t, px, py] of spots) {
        await new Promise((ok) => ((v.onseeked = ok), (v.currentTime = t)));
        x.drawImage(v, 0, 0);
        out.push([...x.getImageData(Math.round(px * (c.width - 1)), Math.round(py * (c.height - 1)), 1, 1).data.slice(0, 3)]);
      }
      return out;
    },
    { b64: data.toString("base64"), spots },
  );
}
const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

/** How long the sound is, how loud, and how high its tone is. */
function listen(page: Page, data: Buffer) {
  return page.evaluate(async (b64) => {
    const b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
    const d = b.getChannelData(0);
    const [from, to] = [Math.floor(d.length * 0.25), Math.floor(d.length * 0.75)];
    let [ups, power] = [0, 0];
    for (let i = from + 1; i < to; i++) {
      if (d[i - 1] < 0 && d[i] >= 0) ups++;
      power += d[i] * d[i];
    }
    return { seconds: b.duration, hz: (ups * b.sampleRate) / (to - from), loud: Math.sqrt(power / (to - from)) };
  }, data.toString("base64"));
}
const clip = readFileSync("e2e/fixtures/clip.mp4");

test("Save a frame: exact steps, kept frames, a ZIP and a sheet", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/save-a-frame");
  await drop(page, "clip.mp4");
  await expect(page.getByRole("region", { name: "Your video" })).toContainText("0:04.0 · 320 × 180");
  const time = page.getByRole("textbox", { name: "Time" });
  await time.fill("1.5");
  await time.press("Enter");

  // One frame, at the video's own size, and the same picture the browser shows there.
  const one = await saved(page, "Download this frame");
  expect(one.name).toMatch(/^clip-0-01-(50|4\d)\.png$/);
  const picture = readPng(one.data);
  expect([picture.width, picture.height]).toEqual([320, 180]);
  const [seen] = await colours(page, clip, [[1.51, 0.3, 0.4]]);
  const at = (Math.round(0.4 * 179) * 320 + Math.round(0.3 * 319)) * 4;
  expect(apart([...picture.rgba.subarray(at, at + 3)], seen)).toBeLessThan(24);

  // Forward and back lands on the same frame.
  const before = await time.inputValue();
  await page.getByRole("button", { name: "One frame forward" }).click();
  await expect(time).not.toHaveValue(before);
  await page.getByRole("button", { name: "One frame back" }).click();
  await expect(time).toHaveValue(before);

  const keep = page.getByRole("button", { name: "Keep this frame" });
  await keep.click();
  await expect(page.getByRole("status").filter({ hasText: "Kept the frame at" })).toBeVisible();
  await keep.click();
  await expect(page.getByText("You already kept this frame.")).toBeVisible();
  await page.getByRole("textbox", { name: "How many" }).fill("5");
  await page.getByRole("button", { name: "Keep evenly spaced frames" }).click();
  await expect(page.getByRole("heading", { name: "Kept frames (6)" })).toBeVisible();
  await page.getByRole("button", { name: /^Remove the frame at/ }).first().click();

  await page.getByRole("button", { name: "JPG", exact: true }).click();
  const all = await saved(page, "Download 5 pictures");
  expect(all.name).toBe("clip-frames.zip");
  const zip = await JSZip.loadAsync(all.data);
  expect(Object.keys(zip.files)).toHaveLength(5);
  for (const n of Object.keys(zip.files)) expect(n).toMatch(/^clip-0-0\d-\d\d\.jpg$/);

  await page.getByRole("button", { name: "PNG", exact: true }).click();
  await page.getByRole("switch", { name: "All on one sheet" }).click();
  await expect(page.getByText("One PNG, 5 frames in 2 rows.")).toBeVisible();
  const sheet = readPng((await saved(page, "Download the sheet")).data);
  expect([sheet.width, sheet.height]).toEqual([3 * 320 + 4 * 14, 2 * 180 + 3 * 14]);
  await page.getByRole("button", { name: "Remove all" }).click();
  await expect(page.getByRole("button", { name: "Download this frame" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Video speed: the length, the pitch and a silent copy", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/video-speed");
  await drop(page, "clip.mp4");
  const was = await listen(page, clip);
  const run = page.getByRole("button", { name: "Change the speed", exact: true });
  await expect(page.getByRole("group", { name: "Length before and after" })).toContainText("0:02.0");
  // The preview really plays at the new speed.
  await expect.poll(() => page.locator("video").first().evaluate((v: HTMLVideoElement) => [v.playbackRate, v.readyState > 1])).toEqual([2, true]);

  await run.click();
  const fast = await saved(page, "Download MP4");
  expect(fast.name).toBe("clip-2x.mp4");
  expect(await facts(fast.data)).toMatchObject({ seconds: 2, size: "320x180", video: "avc", audio: "aac" });
  const natural = await listen(page, fast.data);
  expect(natural.seconds).toBeCloseTo(2, 0);
  expect(Math.abs(natural.hz / was.hz - 1)).toBeLessThan(0.04);
  expect(Math.abs(natural.loud / was.loud - 1)).toBeLessThan(0.15);
  // The picture at one second is what was there at two.
  const spots: [number, number][] = [[0.2, 0.3], [0.5, 0.5], [0.8, 0.7]];
  const [a, b] = [await colours(page, clip, spots.map(([x, y]) => [2.02, x, y])), await colours(page, fast.data, spots.map(([x, y]) => [1.01, x, y]))];
  a.forEach((c, i) => expect(apart(c, b[i])).toBeLessThan(40));

  await page.getByRole("button", { name: "Change the speed again" }).click();
  await page.getByRole("textbox", { name: "New length" }).fill("0:08");
  await page.getByRole("textbox", { name: "New length" }).press("Enter");
  await expect(page.getByRole("button", { name: "0.5×" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/new pictures a second/)).toBeVisible();
  await page.getByRole("button", { name: "Changes too" }).click();
  await run.click();
  const slow = await saved(page, "Download MP4");
  expect(await facts(slow.data)).toMatchObject({ seconds: 8, audio: "aac" });
  expect(Math.abs((await listen(page, slow.data)).hz / (was.hz / 2) - 1)).toBeLessThan(0.04);

  await page.getByRole("button", { name: "Change the speed again" }).click();
  await page.getByRole("button", { name: "None" }).click();
  await page.getByRole("button", { name: "4×", exact: true }).click();
  await run.click();
  expect(await facts((await saved(page, "Download MP4")).data)).toMatchObject({ seconds: 1, audio: null });
  expect(errors).toEqual([]);
});

test("Logo on video: drag, corners, a part with its own times, and the same sound", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/logo-on-video");
  await drop(page, "clip.mp4");
  const go = page.getByRole("button", { name: "Add the logo" });
  await expect(go).toBeDisabled();
  await page.locator('aside input[type="file"]').setInputFiles(SVG);
  await expect(page.getByText("logo.svg")).toBeVisible();
  await page.getByRole("button", { name: "Bottom left" }).click();
  await page.getByRole("slider", { name: "Strength" }).press("End");
  await page.getByRole("slider", { name: "Gap from the edge" }).press("Home");

  // Drag it from the bottom left to the top left. It snaps into the corner.
  const stage = page.getByRole("application", { name: /Drag the logo/ });
  await stage.scrollIntoViewIfNeeded();
  const r = (await stage.boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.1, r.y + r.height * 0.95);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.12, r.y + r.height * 0.4, { steps: 5 });
  await page.mouse.move(r.x + r.width * 0.1, r.y + r.height * 0.08, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Top left" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Part of it" }).click();
  await page.getByRole("textbox", { name: "End", exact: true }).fill("3");
  await page.getByRole("textbox", { name: "End", exact: true }).press("Enter");
  await page.getByRole("textbox", { name: "Start", exact: true }).fill("1");
  await page.getByRole("textbox", { name: "Start", exact: true }).press("Enter");
  // A start past the end takes the end along instead of being cut short.
  await page.getByRole("textbox", { name: "Start", exact: true }).fill("3.2");
  await page.getByRole("textbox", { name: "Start", exact: true }).press("Enter");
  await expect(page.getByRole("textbox", { name: "Start", exact: true })).toHaveValue("0:03.2");
  await expect(page.getByRole("textbox", { name: "End", exact: true })).toHaveValue("0:03.7");
  await page.getByRole("textbox", { name: "Start", exact: true }).fill("1");
  await page.getByRole("textbox", { name: "Start", exact: true }).press("Enter");
  await page.getByRole("textbox", { name: "End", exact: true }).fill("3");
  await page.getByRole("textbox", { name: "End", exact: true }).press("Enter");
  await page.getByRole("switch", { name: "Fade in and out" }).click();
  await go.click();
  const out = await saved(page, "Download MP4");
  expect(out.name).toBe("clip-logo.mp4");
  expect(await facts(out.data)).toMatchObject({ seconds: 4, size: "320x180", video: "avc", audio: "aac" });
  expect(await soundBytes(out.data)).toEqual(await soundBytes(clip));
  const purple = [124, 58, 237];
  const [early, during, late, elsewhere] = await colours(page, out.data, [[0.5, 0.1, 0.09], [2, 0.1, 0.09], [3.5, 0.1, 0.09], [2, 0.6, 0.6]]);
  expect(apart(during, purple)).toBeLessThan(30);
  for (const c of [early, late, elsewhere]) expect(apart(c, purple)).toBeGreaterThan(50);

  await page.getByRole("button", { name: "Change the logo" }).click();
  await page.getByRole("button", { name: "Words", exact: true }).click();
  await expect(go).toBeDisabled();
  await page.getByRole("textbox", { name: "Words", exact: true }).fill("@leafhouse");
  await page.getByRole("switch", { name: "Repeat it across the picture" }).click();
  await expect(page.getByRole("group", { name: "Place" })).toHaveCount(0);
  await expect(go).toBeEnabled();
  expect(errors).toEqual([]);
});

test("Vertical video: the frame that's picked is the one that's saved", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/vertical-video");
  await drop(page, "clip.mp4");
  await expect(page.getByText("Uses 101 × 180 of your picture")).toBeVisible();
  // To the far left with the keyboard, then to the far right by pressing there.
  const stage = page.getByRole("application", { name: /Drag the frame/ });
  await stage.scrollIntoViewIfNeeded();
  const r = (await stage.boundingBox())!;
  await page.mouse.click(r.x + r.width * 0.97, r.y + r.height * 0.5);
  await page.getByRole("button", { name: "720 × 1280" }).click();
  await page.getByRole("button", { name: "Make the video" }).click();
  const right = await saved(page, "Download MP4");
  expect(right.name).toBe("clip-9x16.mp4");
  expect(await facts(right.data)).toMatchObject({ seconds: 4, size: "720x1280", video: "avc", audio: "aac" });
  const spots: [number, number][] = [[0.2, 0.45], [0.8, 0.35], [0.9, 0.6]]; // plain parts of the test picture, on both sides of an edge
  const cut = 101.25 / 320;
  const [a, b] = [await colours(page, clip, spots.map(([x, y]) => [1.02, 1 - cut + x * cut, y])), await colours(page, right.data, spots.map(([x, y]) => [1.02, x, y]))];
  a.forEach((c, i) => expect(apart(c, b[i]), `spot ${i}: ${c} and ${b[i]}`).toBeLessThan(45));

  await page.getByRole("button", { name: "Change the frame" }).click();
  await page.getByRole("button", { name: "1:1" }).click();
  await expect(page.getByRole("switch", { name: "Show what apps cover" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show all of it" }).click();
  await page.getByRole("button", { name: "Colour", exact: true }).click();
  await page.getByRole("textbox", { name: "Colour code" }).fill("#00c853");
  await page.getByRole("button", { name: "Make the video" }).click();
  const square = await saved(page, "Download MP4");
  expect(await facts(square.data)).toMatchObject({ size: "720x720" });
  const [top, middle, bottom] = await colours(page, square.data, [[1, 0.5, 0.08], [1, 0.5, 0.5], [1, 0.5, 0.92]]);
  expect(apart(top, [0, 200, 83])).toBeLessThan(25);
  expect(apart(bottom, [0, 200, 83])).toBeLessThan(25);
  expect(apart(middle, [0, 200, 83])).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

/** The same clip as a phone saves it when it's held upright: sideways pictures, and a tag that says to turn them. */
function turned(data: Buffer): Buffer {
  const out = Buffer.from(data);
  for (let p = out.indexOf("tkhd"); p > 0; p = out.indexOf("tkhd", p + 4)) {
    const matrix = p + (out[p + 4] === 1 ? 56 : 44);
    if (!out.readUInt32BE(matrix + 36)) continue; // the sound has no width
    [0, 0x10000, 0, 0xffff0000, 0, 0, 0, 0, 0x40000000].forEach((v, i) => out.writeUInt32BE(v, matrix + i * 4));
  }
  return out;
}
type Part = [x: number, y: number, w: number, h: number];
/** How far apart two videos look, from 0 to 255, comparing a part of one (from 0 to 1) with a part of the other. Also tries the second one turned. */
function unlike(page: Page, a: Buffer, ta: number, pa: Part, b: Buffer, tb: number, pb: Part): Promise<{ same: number; wrong: number }> {
  return page.evaluate(
    async ([a, ta, pa, b, tb, pb]) => {
      const N = 32;
      const look = async (b64: string, t: number, [x, y, w, h]: number[]) => {
        const v = document.createElement("video");
        v.muted = true;
        v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "video/mp4" }));
        await new Promise((ok, no) => ((v.onloadeddata = ok), (v.onerror = no)));
        await new Promise((ok) => ((v.onseeked = ok), (v.currentTime = t)));
        const c = document.createElement("canvas");
        c.width = c.height = N;
        const g = c.getContext("2d")!;
        g.imageSmoothingQuality = "high";
        g.drawImage(v, x * v.videoWidth, y * v.videoHeight, w * v.videoWidth, h * v.videoHeight, 0, 0, N, N);
        return g.getImageData(0, 0, N, N).data;
      };
      const [p, q] = [await look(a, ta, pa), await look(b, tb, pb)];
      const gap = (to: (x: number, y: number) => number) => {
        let sum = 0;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 3; k++) sum += Math.abs(p[(y * N + x) * 4 + k] - q[to(x, y) * 4 + k]);
        return sum / (N * N * 3);
      };
      const M = N - 1;
      return { same: gap((x, y) => y * N + x), wrong: Math.min(gap((x, y) => (M - y) * N + M - x), gap((x, y) => x * N + y), gap((x, y) => x * N + M - y), gap((x, y) => (M - x) * N + y)) };
    },
    [a.toString("base64"), ta, pa, b.toString("base64"), tb, pb] as const,
  );
}

test("A video filmed upright on a phone stays upright, whichever tool saves it", async ({ page }) => {
  const errors = watchErrors(page);
  const phone = turned(clip);
  const add = () => page.locator('input[type="file"]').first().setInputFiles({ name: "phone.mp4", mimeType: "video/mp4", buffer: phone });
  const near = async (out: Buffer, ta: number, pa: Part, tb: number, pb: Part) => {
    const d = await unlike(page, phone, ta, pa, out, tb, pb);
    expect(d.same, JSON.stringify(d)).toBeLessThan(14);
    expect(d.wrong, JSON.stringify(d)).toBeGreaterThan(d.same * 2);
  };
  const all: Part = [0, 0, 1, 1];

  await page.goto("/video-speed");
  await add();
  await expect(page.getByRole("region", { name: "Your video" })).toContainText("180 × 320");
  await page.getByRole("button", { name: "1.5×", exact: true }).click();
  await page.getByRole("button", { name: "Change the speed", exact: true }).click();
  const fast = (await saved(page, "Download MP4")).data;
  expect(await facts(fast)).toMatchObject({ size: "180x320" });
  await near(fast, 1.52, all, 1.02, all);

  await page.goto("/logo-on-video");
  await add();
  await page.locator('aside input[type="file"]').setInputFiles(SVG);
  await page.getByRole("button", { name: "Bottom right" }).click();
  await page.getByRole("slider", { name: "Strength" }).press("End");
  await page.getByRole("slider", { name: "Gap from the edge" }).press("Home");
  await page.getByRole("button", { name: "Add the logo" }).click();
  const logo = (await saved(page, "Download MP4")).data;
  expect(await facts(logo)).toMatchObject({ size: "180x320" });
  await near(logo, 1.02, [0, 0, 1, 0.6], 1.02, [0, 0, 1, 0.6]);
  const [mark, before] = [await colours(page, logo, [[1.02, 0.9, 0.96]]), await colours(page, phone, [[1.02, 0.9, 0.96]])];
  expect(apart(mark[0], [124, 58, 237])).toBeLessThan(40);
  expect(apart(before[0], [124, 58, 237])).toBeGreaterThan(50);

  // The far corner of a zoomed square: 72 of the 180 across, and 72 of the 320 down.
  await page.goto("/vertical-video");
  await add();
  await page.getByRole("button", { name: "1:1" }).click();
  await page.getByRole("slider", { name: "Zoom" }).press("End");
  const stage = page.getByRole("application", { name: /Drag the frame/ });
  await stage.scrollIntoViewIfNeeded();
  const r = (await stage.boundingBox())!;
  await page.mouse.click(r.x + r.width * 0.97, r.y + r.height * 0.97);
  await expect(page.getByText("Uses 72 × 72 of your picture")).toBeVisible();
  await page.getByRole("button", { name: "Make the video" }).click();
  const square = (await saved(page, "Download MP4")).data;
  await near(square, 1.02, [0.6, 1 - 72 / 320, 0.4, 72 / 320], 1.02, all);
  expect(errors).toEqual([]);
});

test("Vertical video: the guide and the blurred background", async ({ page }) => {
  await page.goto("/vertical-video");
  await drop(page, "clip.webm");
  const out = page.getByRole("img", { name: "The new video" });
  const spot = (x: number, y: number) => out.evaluate((c: HTMLCanvasElement, [x, y]) => [...c.getContext("2d")!.getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data], [x, y]);
  await expect.poll(async () => (await spot(0.5, 0.5))[3]).toBe(255);
  const covered = await spot(0.5, 0.1);
  await pick(page, "App", "TikTok");
  await expect.poll(() => spot(0.5, 0.1)).not.toEqual(covered); // TikTok covers less at the top
  await page.getByRole("switch", { name: "Show what apps cover" }).click();
  await page.getByRole("button", { name: "Show all of it" }).click();
  const soft = await spot(0.5, 0.05);
  expect(soft[3]).toBe(255);
  await page.getByRole("button", { name: "Make the video" }).click();
  const { data } = await saved(page, "Download MP4");
  expect(await facts(data)).toMatchObject({ size: "1080x1920", video: "avc", audio: "aac" });
  const [saw] = await colours(page, data, [[0, 0.5, 0.05]]);
  expect(apart(saw, soft)).toBeLessThan(40);
});

test("Subtitles: paste, time, fix, undo and save all three ways", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/subtitles");
  await drop(page, "clip.mp4");
  await expect(page.getByRole("button", { name: "Save the video" })).toBeDisabled();
  await page.getByRole("button", { name: "Paste a script" }).click();
  await page.getByRole("textbox", { name: "Paste everything that is said" }).fill("Hello there. This is the second line.");
  await page.getByRole("button", { name: "Make the lines" }).click();
  const rows = page.getByRole("list", { name: "Subtitle lines" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);

  await page.getByRole("textbox", { name: "End of line 1" }).fill("1");
  await page.getByRole("textbox", { name: "End of line 1" }).press("Enter");
  await page.getByRole("textbox", { name: "Start of line 2" }).fill("0:02");
  await page.getByRole("textbox", { name: "Start of line 2" }).press("Enter");
  await page.getByRole("textbox", { name: "Words of line 1" }).fill("Hello <b>everyone</b> & all");
  await expect(rows.first()).toContainText("Too quick to read");
  await expect(page.getByText("1 to look at")).toBeVisible();
  await page.getByRole("textbox", { name: "Words of line 1" }).fill("Hello you");

  await page.getByRole("button", { name: "Split line 2 in two" }).click();
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Remove line 1" }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByRole("textbox", { name: "Words of line 1" })).toHaveValue("Hello you");

  // The block moves with the mouse and stops at the end of the video.
  const block = page.getByRole("group", { name: "Lines on the timeline" }).getByRole("button", { name: /^Line 2/ });
  const b = (await block.boundingBox())!;
  await page.mouse.move(b.x + 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 42, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("textbox", { name: "Start of line 2" })).not.toHaveValue("0:02.0");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("textbox", { name: "Start of line 2" })).toHaveValue("0:02.0");

  await page.getByRole("button", { name: "SRT", exact: true }).click();
  const srt = await saved(page, "Download SRT");
  expect(srt.name).toBe("clip.srt");
  expect(srt.data.toString()).toBe("1\n00:00:00,000 --> 00:00:01,000\nHello you\n\n2\n00:00:02,000 --> 00:00:04,000\nThis is the second line.\n");
  await page.getByRole("button", { name: "VTT", exact: true }).click();
  expect((await saved(page, "Download VTT")).data.toString()).toMatch(/^WEBVTT\n\n00:00:00\.000 --> 00:00:01\.000\nHello you\n/);

  await page.getByRole("button", { name: "Video", exact: true }).click();
  await page.getByRole("slider", { name: "Size" }).press("End");
  await page.getByRole("textbox", { name: "Box code" }).fill("#ff00ff");
  await page.getByRole("button", { name: "Middle", exact: true }).click();
  await page.getByRole("button", { name: "Save the video" }).click();
  const out = await saved(page, "Download MP4");
  expect(out.name).toBe("clip-subtitles.mp4");
  expect(await facts(out.data)).toMatchObject({ seconds: 4, size: "320x180", audio: "aac" });
  // The box shows only while a line is on, just above the letters in the middle of the picture.
  const on = (c: number[]) => c[0] > 190 && c[1] < 90 && c[2] > 190;
  const seen = await colours(page, out.data, [[0.5, 0.5, 0.45], [1.5, 0.5, 0.45], [0.5, 0.5, 0.9]]);
  expect(seen.map(on), JSON.stringify(seen)).toEqual([true, false, false]);
  expect(errors).toEqual([]);
});

test("Subtitles: open a file, time by tapping, and get the lines back with another video", async ({ page }) => {
  await page.goto("/subtitles");
  await drop(page, "clip.mp4");
  const file = (name: string, text: string) => page.getByLabel("Subtitle file").setInputFiles({ name, mimeType: "", buffer: Buffer.from(text, "latin1") });
  await file("empty.srt", "nothing here");
  await expect(page.getByText("There are no subtitles in empty.srt")).toBeVisible();
  // An old file that isn't UTF-8, with one line after the end of the video.
  await file("old.srt", "1\r\n00:00:00,500 --> 00:00:01,000\r\n<i>Caf\xe9</i> open\r\n\r\n2\r\n00:00:01,500 --> 00:00:02,000\r\nSecond line\r\n\r\n3\r\n00:01:00,000 --> 00:01:02,000\r\nToo late\r\n");
  await expect(page.getByText("2 lines opened. 1 left out")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Words of line 1" })).toHaveValue("Café open");

  await page.getByRole("button", { name: "Time them by tapping" }).click();
  await expect(page.getByText("Line 1 of 2.")).toBeVisible();
  const time = () => page.locator("video").first().evaluate((v: HTMLVideoElement) => v.currentTime);
  await expect.poll(time).toBeGreaterThan(0.6);
  await page.keyboard.press("Space");
  await expect(page.getByText("Line 2 of 2.")).toBeVisible();
  await expect.poll(time).toBeGreaterThan(1.8);
  await page.keyboard.press("Space");
  await expect(page.getByText("That was the last line.")).toBeVisible();
  await page.getByRole("button", { name: "The last line ends now" }).click();
  await expect(page.getByText("All lines are timed.")).toBeVisible();
  const at = async (name: string) => Number((await page.getByRole("textbox", { name }).inputValue()).split(":")[1]);
  expect(await at("Start of line 1")).toBeGreaterThanOrEqual(0.6);
  expect(await at("Start of line 2")).toBeGreaterThanOrEqual(1.8);
  expect(await at("End of line 1")).toBe(await at("Start of line 2"));
  // All the tapping is one step to undo.
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await at("Start of line 1")).toBe(0.5);
  expect(await at("Start of line 2")).toBe(1.5);

  await page.getByRole("button", { name: "Change video" }).click();
  await drop(page, "silent.mov");
  await page.getByRole("button", { name: /^Bring back the 2 lines/ }).click();
  await expect(page.getByRole("textbox", { name: "Words of line 1" })).toHaveValue("Café open");
});

test("The video tools: cancel, one orange button, and no sideways scrolling on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const slug of ["save-a-frame", "video-speed", "logo-on-video", "vertical-video", "subtitles"]) {
    await page.goto(`/${slug}`);
    await drop(page, "clip.mp4");
    await expect(page.getByRole("region", { name: "Your video" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), slug).toBeLessThanOrEqual(390);
    expect(await page.locator("main button.bg-cta:visible").count(), slug).toBe(1);
  }
  await page.goto("/vertical-video");
  await drop(page, "clip.mp4");
  await page.getByRole("button", { name: "Make the video" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Make the video" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
});
