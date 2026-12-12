import { readFileSync } from "node:fs";
import { expect as check, type Page, test } from "@playwright/test";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
import { watchErrors } from "./helpers";

// Converting video is slow work on a busy computer.
const expect = check.configure({ timeout: 20_000 });

// A made-up camera and microphone, and a browser that says yes to every question.
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--auto-select-desktop-capture-source=Entire screen"] } });

test.beforeEach(() => test.slow());

async function download(page: Page, button: string) {
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  const input = new Input({ source: new BufferSource(new Uint8Array(readFileSync(await d.path()))), formats: ALL_FORMATS });
  const [v, a] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
  return { name: d.suggestedFilename(), video: v ? await v.getCodec() : null, audio: a ? await a.getCodec() : null, seconds: await input.computeDuration() };
}

test("only the recorder page may use the camera, microphone and screen", async ({ request }) => {
  expect((await request.get("/trim-video")).headers()["permissions-policy"]).toContain("camera=(), microphone=()");
  expect((await request.get("/screen-recorder")).headers()["permissions-policy"]).toContain("camera=(self), microphone=(self), display-capture=(self)");
});

test("records the camera with sound, pauses, and saves an MP4", async ({ page }) => {
  const errors = watchErrors(page);
  // Notes how long the recorder was told to run. Its own events can arrive seconds late on a busy computer.
  await page.addInitScript(() => {
    const ran = { total: 0, since: 0 };
    Object.assign(window, { ran });
    for (const name of ["start", "resume", "pause", "stop"] as const) {
      const real = MediaRecorder.prototype[name];
      MediaRecorder.prototype[name] = function (this: MediaRecorder, slice?: number) {
        if (ran.since) ran.total += (performance.now() - ran.since) / 1000;
        ran.since = name === "start" || name === "resume" ? performance.now() : 0;
        real.call(this, slice);
      };
    }
  });
  // Coming from another page without a fresh load, the old page's rules would still block the camera.
  await page.goto("/media-tools");
  await page.getByRole("main").getByRole("link", { name: /Screen & voice recorder/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Screen & voice recorder");
  await expect.poll(() => page.evaluate(() => (document as unknown as { featurePolicy: { allowsFeature: (f: string) => boolean } }).featurePolicy.allowsFeature("microphone")).catch(() => false)).toBe(true);

  await page.getByRole("button", { name: "Camera" }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByText("Get ready")).toBeVisible();
  const box = page.getByRole("region", { name: "Recording" });
  await expect(box.getByText(/^0:(0[2-9]|[1-5]\d)$/)).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(box).toContainText("Paused");
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Carry on" }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Stop" }).click();

  const mp4 = await download(page, "Download MP4");
  expect(mp4.name).toMatch(/^camera-\d{4}-\d\d-\d\d-\d{4}\.mp4$/);
  expect(mp4).toMatchObject({ video: "avc", audio: "aac" });
  // The three seconds of pause aren't in the file.
  const ran = await page.evaluate(() => (window as unknown as { ran: { total: number } }).ran.total);
  expect(ran).toBeGreaterThan(2);
  expect(Math.abs(mp4.seconds - ran)).toBeLessThan(1.5);
  await expect(page.getByText("Saved to your downloads.")).toBeVisible();
  expect((await download(page, "Download WebM")).video).toBe("vp8");
  expect(errors).toEqual([]);
});

test("records a voice note and saves an MP3", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/screen-recorder");
  await page.getByRole("button", { name: "Voice", exact: true }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByRole("region", { name: "Recording" }).getByText(/^0:(0[2-9]|[1-5]\d)$/)).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  expect(await download(page, "Download MP3")).toMatchObject({ video: null, audio: "mp3" });
  expect(errors).toEqual([]);
});

test("records the screen and mixes in the voice", async ({ page }) => {
  await page.goto("/screen-recorder");
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByRole("region", { name: "Recording" }).getByText(/^0:(0[1-9]|[1-5]\d)$/)).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  expect(await download(page, "Download MP4")).toMatchObject({ video: "avc", audio: "aac" });
});

test("keeps a short recording when the first frame comes late", async ({ page }) => {
  await page.goto("/screen-recorder");
  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement("canvas");
      const x = c.getContext("2d")!;
      const stream = c.captureStream(30);
      const began = performance.now();
      setInterval(() => performance.now() - began > 7000 && (x.fillRect(Math.random() * 200, 0, 20, 20), 0), 33);
      return stream;
    };
  });
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByText("Finishing the recording…")).toBeVisible();
  expect((await download(page, "Download WebM")).video).toBe("vp8");
});

test("cancels before it starts, and says so when nothing was shared", async ({ page }) => {
  await page.goto("/screen-recorder");
  await page.getByRole("button", { name: "Camera" }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Start recording" })).toBeEnabled();

  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = () => Promise.reject(new DOMException("no", "NotAllowedError"));
  });
  await page.getByRole("button", { name: "Screen", exact: true }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nothing was shared" })).toBeVisible();
});

test("still works when the browser blocks site storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });
  });
  await page.goto("/screen-recorder");
  await page.getByRole("button", { name: "Voice", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start recording" })).toBeEnabled();
});
