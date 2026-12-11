/**
 * qpdf (Apache-2.0), compiled to WebAssembly, for adding and removing PDF passwords.
 * Loaded only by Protect & unlock PDF. Each job gets a fresh copy of the program,
 * because a compiled C program can only run its main() once.
 */

interface Qpdf {
  callMain(args: string[]): number;
  FS: { writeFile(path: string, data: Uint8Array): void; readFile(path: string): Uint8Array };
}

export interface QpdfRun {
  /** 0 = done, 2 = error, 3 = done with warnings. */
  code: number;
  out?: Uint8Array;
  messages: string;
}

let wasmUrl = () => new URL("@neslinesli93/qpdf-wasm/dist/qpdf.wasm", import.meta.url).toString();

/** Tests in Node point qpdf at the wasm file on disk. */
export function setQpdfWasm(path: string) {
  wasmUrl = () => path;
}

/** Run qpdf on one file. `args` use /in.pdf and /out.pdf. */
export async function runQpdf(input: Uint8Array | null, args: string[]): Promise<QpdfRun> {
  const { default: create } = (await import("@neslinesli93/qpdf-wasm")) as unknown as { default: (o: object) => Promise<Qpdf> };
  const lines: string[] = [];
  // qpdf prints through console.log and console.error, which it picks up when it starts. Catch them for this job only.
  const { log, error } = console;
  console.log = (...a: unknown[]) => lines.push(a.join(" "));
  console.error = console.log;
  let q: Qpdf;
  try {
    q = await create({ locateFile: wasmUrl, noInitialRun: true });
  } finally {
    console.log = log;
    console.error = error;
  }
  if (input) q.FS.writeFile("/in.pdf", input);
  let code: number;
  try {
    code = q.callMain(args);
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (typeof status !== "number") throw e;
    code = status;
  }
  let out: Uint8Array | undefined;
  if ((code === 0 || code === 3) && args.includes("/out.pdf")) {
    try {
      out = q.FS.readFile("/out.pdf");
    } catch {
      out = undefined;
    }
  }
  return { code, out, messages: lines.join("\n") };
}

export type LockState = "open" | "needs-password" | "restricted";

/** Is the PDF locked? "restricted" files open without a password but carry an owner lock (no printing, copying…). */
export async function lockState(input: Uint8Array): Promise<LockState> {
  const r = await runQpdf(input, ["--requires-password", "/in.pdf"]);
  // qpdf answers 0 when a password is needed, but this build stops with "invalid password" (code 2) instead.
  if (r.code === 0 || /invalid password/i.test(r.messages)) return "needs-password";
  if (r.code === 3) return "restricted";
  // Otherwise 2: a plain file says nothing; a broken one explains why.
  if (r.messages.trim() && !/not encrypted/i.test(r.messages)) throw new Error("it doesn't open as a PDF");
  return "open";
}

export class WrongPassword extends Error {}

/** Remove the password and owner lock. Throws WrongPassword when the password doesn't open it. */
export async function unlockPdf(input: Uint8Array, password: string): Promise<Uint8Array> {
  const r = await runQpdf(input, [`--password=${password}`, "--decrypt", "/in.pdf", "/out.pdf"]);
  if (/invalid password/i.test(r.messages)) throw new WrongPassword("That password doesn't open this PDF.");
  if (!r.out) throw new Error(r.messages.split("\n").find(Boolean) || "qpdf couldn't unlock this file");
  return r.out;
}

/** Lock a PDF with a password to open it, using AES-256. */
export async function protectPdf(input: Uint8Array, password: string): Promise<Uint8Array> {
  const r = await runQpdf(input, ["--encrypt", `--user-password=${password}`, `--owner-password=${password}`, "--bits=256", "--", "/in.pdf", "/out.pdf"]);
  if (!r.out) throw new Error(r.messages.split("\n").find(Boolean) || "qpdf couldn't protect this file");
  return r.out;
}
