import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import JSZip from "jszip";
import { watchErrors } from "./helpers";

const fixture = (name: string) => `e2e/fixtures/${name}`;

async function saved(page: Page, button: RegExp | string) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) };
}
const drop = (page: Page, files: string | string[]) => page.locator('input[type="file"]').first().setInputFiles(([] as string[]).concat(files).map(fixture));
/** What's in an MP4: the four-letter names that only appear for a picture or a sound track. */
const tracks = (data: Buffer) => ({ video: data.includes("vide"), audio: data.includes("soun") });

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
  expect(tracks(m4a.data)).toEqual({ video: false, audio: true });

  // Changing a setting makes the finished file out of date.
  await page.getByRole("button", { name: "MP3", exact: true }).click();
  await page.getByRole("button", { name: "Get the sound" }).click();
  await expect(page.getByText("clip.mp3 is ready.")).toBeVisible();
  // The finished sound plays on the page, so the security headers allow it.
  await list.getByRole("button", { name: "Play clip.mp3" }).click();
  await expect(list.getByRole("button", { name: "Pause clip.mp3" })).toBeVisible();
  const mp3 = await saved(page, "Download MP3");
  expect(mp3.data.subarray(0, 3).toString() === "ID3" || mp3.data[0] === 0xff).toBe(true);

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
