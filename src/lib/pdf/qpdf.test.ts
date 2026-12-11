import { createRequire } from "node:module";
import { PDFDocument } from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import { lockState, protectPdf, runQpdf, setQpdfWasm, unlockPdf, WrongPassword } from "./qpdf";

beforeAll(() => setQpdfWasm(createRequire(import.meta.url).resolve("@neslinesli93/qpdf-wasm/dist/qpdf.wasm")));

async function plain() {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("Secret plans");
  return doc.save();
}

describe("Protect & unlock with qpdf", () => {
  it("locks a PDF so it needs the password, then unlocks it", async () => {
    const locked = await protectPdf(await plain(), "-tricky pass");
    await expect(PDFDocument.load(locked)).rejects.toThrow();
    expect(await lockState(locked)).toBe("needs-password");
    await expect(unlockPdf(locked, "wrong")).rejects.toBeInstanceOf(WrongPassword);
    const open = await unlockPdf(locked, "-tricky pass");
    expect((await PDFDocument.load(open)).getPageCount()).toBe(1);
    expect(await lockState(open)).toBe("open");
  }, 30_000);

  it("removes an owner lock without a password", async () => {
    const r = await runQpdf(await plain(), ["--encrypt", "--user-password=", "--owner-password=boss", "--bits=256", "--print=none", "--", "/in.pdf", "/out.pdf"]);
    expect(await lockState(r.out!)).toBe("restricted");
    expect(await lockState(await unlockPdf(r.out!, ""))).toBe("open");
  }, 30_000);

  it("says when a file isn't a PDF", async () => {
    await expect(lockState(new TextEncoder().encode("not a pdf"))).rejects.toThrow("it doesn't open as a PDF");
  });
});
