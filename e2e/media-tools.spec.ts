import { readFileSync } from "node:fs";
import { expect as check, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
import { watchErrors } from "./helpers";

// Reading and converting media is slow work on a busy computer.
const expect = check.configure({ timeout: 20_000 });
const fixture = (name: string) => `e2e/fixtures/${name}`;

async function saved(page: Page, button: RegExp | string) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) };
}
const drop = (page: Page, files: string | string[]) => page.locator('input[type="file"]').first().setInputFiles(([] as string[]).concat(files).map(fixture));

/** Reads a finished file back: its length, frame size and tracks. */
async function facts(data: Buffer) {
  const input = new Input({ source: new BufferSource(new Uint8Array(data)), formats: ALL_FORMATS });
  const [v, a] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
  return { format: (await input.getFormat()).name, seconds: Math.round((await input.computeDuration()) * 10) / 10, width: v ? await v.getDisplayWidth() : 0, video: v ? await v.getCodec() : null, audio: a ? await a.getCodec() : null };
}

test("Extract audio: copies AAC, makes an MP3 and explains a silent video", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/extract-audio");
  await drop(page, "clip.mp4");
  const list = page.getByRole("region", { name: "Videos" });
  await expect(list).toContainText("0:04 · AAC");

  await page.getByRole("button", { name: "M4A", exact: true }).click();
  await expect(page.getByText("No quality lost")).toBeVisible();
  await page.getByRole("button", { name: "Get the sound" }).click();
  await expect(list).toContainText("copied with no loss");
  const m4a = await saved(page, "Download M4A");
  expect(m4a.name).toBe("clip.m4a");
  expect(await facts(m4a.data)).toMatchObject({ seconds: 4, video: null, audio: "aac" });

  // Changing a setting makes the finished file out of date.
  await page.getByRole("button", { name: "MP3", exact: true }).click();
  await page.getByRole("button", { name: "Get the sound" }).click();
  await expect(page.getByText("clip.mp3 is ready.")).toBeVisible();
  // The finished sound plays on the page, so the security headers allow it.
  await list.getByRole("button", { name: "Play clip.mp3" }).click();
  await expect(list.getByRole("button", { name: "Pause clip.mp3" })).toBeVisible();
  const mp3 = await saved(page, "Download MP3");
  expect(await facts(mp3.data)).toMatchObject({ format: "MP3", audio: "mp3" });

  await drop(page, "silent.mov");
  await expect(list).toContainText("This video has no sound.");
  expect(errors).toEqual([]);
});

test("Audio converter: converts a voice message and a song together", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/audio-converter");
  await drop(page, ["voice.opus", "tone.mp3"]);
  const list = page.getByRole("region", { name: "Files" });
  await expect(list).toContainText("0:02 · Opus");
  await page.getByRole("button", { name: "WAV", exact: true }).click();
  await expect(page.getByRole("group", { name: "Quality" })).toHaveCount(0);
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(page.getByText("2 files are ready.")).toBeVisible();
  const { name, data } = await saved(page, "Download 2 files as a ZIP");
  expect(name).toBe("audio.zip");
  const zip = await JSZip.loadAsync(data);
  expect(Object.keys(zip.files).sort()).toEqual(["tone.wav", "voice.wav"]);
  expect((await zip.file("voice.wav")!.async("nodebuffer")).subarray(0, 4).toString()).toBe("RIFF");
  expect(errors).toEqual([]);
});

test("Audio converter: turns down other files and damaged ones", async ({ page }) => {
  await page.goto("/audio-converter");
  const input = page.locator('input[type="file"]').first();
  await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.getByRole("alert").filter({ hasText: "notes.txt" })).toContainText("isn't a video or a sound file");
  await input.setInputFiles({ name: "broken.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("not really a song") });
  await expect(page.getByRole("region", { name: "Files" })).toContainText("isn't a video or audio file this tool can open");
  await expect(page.getByRole("button", { name: "Convert", exact: true })).toBeDisabled();
});

test("Trim video & audio: exact, fast and sound-only cuts", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/trim-video");
  await drop(page, "clip.mp4");
  const box = page.getByRole("region", { name: "Trim", exact: true });
  await expect(box).toContainText("0:04.0 · 320 × 180");
  await expect(page.getByRole("button", { name: "Trim", exact: true })).toBeDisabled();
  // The preview really plays, so the security headers let it.
  await expect.poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1);

  await page.getByRole("textbox", { name: "Start", exact: true }).fill("1.5");
  await page.getByRole("textbox", { name: "End", exact: true }).fill("0:03");
  await page.getByRole("textbox", { name: "End", exact: true }).press("Enter");
  await expect(box).toContainText("Selected 0:01.5");
  await page.getByRole("slider", { name: "End" }).press("ArrowLeft");
  await expect(box).toContainText("Selected 0:01.4");
  await page.getByRole("button", { name: "Trim", exact: true }).click();
  const exact = await saved(page, "Download MP4");
  expect(exact.name).toBe("clip-trimmed.mp4");
  expect(await facts(exact.data)).toMatchObject({ seconds: 1.4, width: 320, video: "avc", audio: "aac" });

  await page.getByRole("button", { name: "Fast" }).click();
  await page.getByRole("button", { name: "Trim", exact: true }).click();
  expect((await facts((await saved(page, "Download MP4")).data)).video).toBe("avc");

  await page.getByRole("button", { name: "Different file" }).click();
  await drop(page, "tone.mp3");
  await expect(page.getByRole("group", { name: "Cut" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "End", exact: true }).fill("1");
  await page.getByRole("textbox", { name: "End", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Trim", exact: true }).click();
  expect(await facts((await saved(page, "Download MP3")).data)).toMatchObject({ format: "MP3", seconds: 1 });
  expect(errors).toEqual([]);
});

test("Compress video: fits a size, removes the sound and says when a file already fits", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/compress-video");
  await drop(page, "clip.mp4");
  await page.getByRole("button", { name: "Discord" }).click();
  await expect(page.getByText("so it already fits")).toBeVisible();
  await expect(page.getByRole("button", { name: "Compress video" })).toBeDisabled();

  await page.getByRole("button", { name: "Custom" }).click();
  await page.getByLabel("Largest size").fill("0.07");
  await page.getByLabel("Remove the sound").click();
  await expect(page.getByText("under 0.07 MB")).toBeVisible();
  await page.getByRole("button", { name: "Compress video" }).click();
  const { name, data } = await saved(page, "Download MP4");
  expect(name).toBe("clip-small.mp4");
  expect(data.length).toBeLessThanOrEqual(70_000);
  expect(await facts(data)).toMatchObject({ seconds: 4, video: "avc", audio: null });

  await page.getByLabel("Largest size").fill("0.001");
  await expect(page.getByText("too long for this size")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Video to GIF: guesses the size and makes the GIF", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/video-to-gif");
  await drop(page, "clip.mp4");
  await page.getByRole("button", { name: "Light" }).click();
  await page.getByRole("textbox", { name: "End", exact: true }).fill("2");
  await page.getByRole("textbox", { name: "End", exact: true }).press("Enter");
  await expect(page.getByText(/^About \d/)).toBeVisible();
  await page.getByRole("button", { name: "Make GIF" }).click();
  await expect(page.getByText("320 × 180 · 10 frames")).toBeVisible();
  const { name, data } = await saved(page, "Download GIF");
  expect(name).toBe("clip.gif");
  expect(data.subarray(0, 6).toString()).toBe("GIF89a");

  await page.goto("/video-to-gif");
  await drop(page, "tone.mp3");
  await expect(page.getByRole("alert").filter({ hasText: "tone.mp3" })).toContainText("sound but no picture");
  expect(errors).toEqual([]);
});

test("Media page lists its tools", async ({ page }) => {
  await page.goto("/media-tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Media tools");
  await expect(page.getByRole("main").getByRole("link", { name: /Trim video & audio/ }).first()).toHaveAttribute("href", "/trim-video");
});
