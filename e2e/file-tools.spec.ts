import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { watchErrors } from "./helpers";

const drop = (page: import("@playwright/test").Page, files: { name: string; mimeType: string; buffer: Buffer }[]) => page.locator('input[type="file"]').first().setInputFiles(files);

test("File hash: checksums match Node and the compare box finds the match", async ({ page }) => {
  const errors = watchErrors(page);
  const data = Buffer.from("hello world\n".repeat(5000));
  const sha256 = createHash("sha256").update(data).digest("hex");
  await page.goto("/file-hash");
  await drop(page, [{ name: "release.iso", mimeType: "application/octet-stream", buffer: data }]);
  await expect(page.getByLabel("SHA-256 checksum", { exact: true })).toHaveText(sha256);
  await expect(page.getByLabel("MD5 checksum", { exact: true })).toHaveText(createHash("md5").update(data).digest("hex"));
  await expect(page.getByLabel("SHA-512 checksum", { exact: true })).toHaveText(createHash("sha512").update(data).digest("hex"));

  await page.getByLabel("Checksum to compare").fill(`${sha256.toUpperCase()}  release.iso`);
  await expect(page.getByRole("status")).toContainText("It matches. The SHA-256 checksum is the same");
  await page.getByLabel("Checksum to compare").fill("d41d8cd98f00b204e9800998ecf8427e");
  await expect(page.getByRole("status")).toContainText("No match");
  expect(errors).toEqual([]);
});

test("Encrypt a file: lock, then unlock with the right password only", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await page.goto("/encrypt-file");
  await drop(page, [{ name: "secret plan.txt", mimeType: "text/plain", buffer: Buffer.from("meet at noon") }]);
  const lock = page.getByRole("button", { name: "Lock and download" });
  await page.getByLabel("Password", { exact: true }).fill("lamp river orange cloud");
  await page.getByLabel("Type it again").fill("lamp river orange");
  await expect(page.getByText("The two passwords are different.")).toBeVisible();
  await expect(lock).toBeDisabled();
  await page.getByLabel("Type it again").fill("lamp river orange cloud");
  const [download] = await Promise.all([page.waitForEvent("download"), lock.click()]);
  expect(download.suggestedFilename()).toBe("secret plan.txt.locked");
  const locked = readFileSync(await download.path());
  expect(locked.subarray(0, 7).toString()).toBe("TABLOCK");
  expect(locked.toString("latin1")).not.toContain("secret plan");

  await page.getByRole("button", { name: "Different file" }).click();
  await drop(page, [{ name: "secret plan.txt.locked", mimeType: "application/octet-stream", buffer: locked }]);
  await expect(page.getByText("Locked file. Type its password to unlock it.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Unlock and download" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Wrong password" })).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("lamp river orange cloud");
  const [back] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Unlock and download" }).click()]);
  expect(back.suggestedFilename()).toBe("secret plan.txt");
  expect(readFileSync(await back.path(), "utf8")).toBe("meet at noon");
  expect(errors).toEqual([]);
});

test("ZIP maker & opener: zips files, then opens the ZIP and saves one", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/zip-files");
  await drop(page, [
    { name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("first") },
    { name: "b.txt", mimeType: "text/plain", buffer: Buffer.from("second") },
  ]);
  const list = page.getByRole("region", { name: "Files to zip" });
  await expect(list).toContainText("2 files");
  await page.getByRole("button", { name: "Remove b.txt" }).click();
  await expect(list).toContainText("1 file");
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "c.txt", mimeType: "text/plain", buffer: Buffer.from("third") }]);
  await expect(list).toContainText("2 files");
  await page.getByLabel("ZIP name").fill("notes");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Make ZIP" }).click()]);
  expect(download.suggestedFilename()).toBe("notes.zip");
  const zipped = readFileSync(await download.path());
  const z = await JSZip.loadAsync(zipped);
  expect(Object.keys(z.files).sort()).toEqual(["a.txt", "c.txt"]);

  await page.goto("/zip-files");
  const nested = new JSZip();
  nested.file("docs/readme.txt", "read me");
  nested.file("photo.jpg", Buffer.from([1, 2, 3]));
  await drop(page, [{ name: "bundle.zip", mimeType: "application/zip", buffer: Buffer.from(await nested.generateAsync({ type: "uint8array" })) }]);
  const contents = page.getByRole("region", { name: "ZIP contents" });
  await expect(contents).toContainText("2 files");
  const [saved] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download docs/readme.txt" }).click()]);
  expect(saved.suggestedFilename()).toBe("readme.txt");
  expect(readFileSync(await saved.path(), "utf8")).toBe("read me");

  await page.getByRole("button", { name: "Different file" }).click();
  await drop(page, [{ name: "broken.zip", mimeType: "application/zip", buffer: Buffer.from("not really a zip") }]);
  await expect(page.getByRole("alert").filter({ hasText: "ZIP" })).toContainText("can't be opened as a ZIP");
  expect(errors).toEqual([]);
});

test("File tools section page lists the three tools", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/file-tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("File tools");
  for (const name of ["ZIP maker & opener", "File hash", "Encrypt a file"]) await expect(page.getByRole("link", { name: new RegExp(`^${name}`) }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
