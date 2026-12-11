import { createHash } from "node:crypto";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { hashAll, Md5, md5, readHash } from "./hash";
import { isLocked, lockedName, LockError, lockFile, ROUNDS, unlockFile } from "./lock";
import { decodeName, isPacked, makeZip, openZip, uniqueNames, ZipError } from "./zip";

const bytes = (n: number, seed = 7) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) & 255);
const nodeHash = (algo: string, b: Uint8Array) => createHash(algo).update(b).digest("hex");

describe("MD5", () => {
  it("matches Node at the lengths where padding goes wrong", () => {
    for (const n of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 100_003]) expect(md5(bytes(n)), `${n} bytes`).toBe(nodeHash("md5", bytes(n)));
  });

  it("gives the same answer when fed in pieces", () => {
    const b = bytes(1000);
    const h = new Md5();
    for (const cut of [[0, 3], [3, 70], [70, 70], [70, 640], [640, 1000]]) h.update(b.subarray(cut[0], cut[1]));
    expect(h.hex()).toBe(nodeHash("md5", b));
  });

  it("hashes text the usual way", () => {
    expect(md5(new TextEncoder().encode("The quick brown fox jumps over the lazy dog"))).toBe("9e107d9d372bb6826bd81d3542a419d6");
  });
});

describe("hashAll", () => {
  it("matches Node for every algorithm", async () => {
    const b = bytes(5000);
    const h = await hashAll(b);
    expect(h).toEqual({
      "SHA-256": nodeHash("sha256", b),
      MD5: nodeHash("md5", b),
      "SHA-1": nodeHash("sha1", b),
      "SHA-512": nodeHash("sha512", b),
      "SHA-384": nodeHash("sha384", b),
    });
  });
});

describe("readHash", () => {
  const sha = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  it("reads hashes in the forms download pages use", () => {
    expect(readHash(sha.toUpperCase())).toEqual({ hex: sha, algos: ["SHA-256"] });
    expect(readHash(`${sha}  ubuntu.iso`)).toEqual({ hex: sha, algos: ["SHA-256"] });
    expect(readHash(`  ${sha.slice(0, 32)} ${sha.slice(32)} `)?.hex).toBe(sha);
    expect(readHash("d41d8cd98f00b204e9800998ecf8427e")?.algos).toEqual(["MD5"]);
    expect(readHash("not a hash")).toBeNull();
    expect(readHash("abc123")).toBeNull();
  });
});

describe("lockFile", () => {
  const data = bytes(3000);
  const fast = 1000;

  it("uses OWASP's 600,000 rounds by default", () => {
    expect(ROUNDS).toBe(600_000);
  });

  it("locks and unlocks, keeping the name inside", async () => {
    const locked = await lockFile(data, "tax return 2026 é.pdf", "correct horse", fast);
    expect(isLocked(locked)).toBe(true);
    expect(isLocked(data)).toBe(false);
    expect(new TextDecoder().decode(locked)).not.toContain("tax return");
    const out = await unlockFile(locked, "correct horse");
    expect(out.name).toBe("tax return 2026 é.pdf");
    expect(out.data).toEqual(data);
    expect(lockedName("a.pdf")).toBe("a.pdf.locked");
  });

  it("refuses a wrong password and any changed byte", async () => {
    const locked = await lockFile(data, "a.txt", "pw", fast);
    await expect(unlockFile(locked, "PW")).rejects.toThrow(LockError);
    const body = locked.slice();
    body[body.length - 100] ^= 1;
    await expect(unlockFile(body, "pw")).rejects.toMatchObject({ reason: "wrong" });
    const head = locked.slice();
    head[20] ^= 1; // a byte of the salt
    await expect(unlockFile(head, "pw")).rejects.toMatchObject({ reason: "wrong" });
    const version = locked.slice();
    version[7] = 2;
    await expect(unlockFile(version, "pw")).rejects.toMatchObject({ reason: "version" });
    await expect(unlockFile(data, "pw")).rejects.toMatchObject({ reason: "not-locked" });
  });

  it("makes a different file every time", async () => {
    const a = await lockFile(data, "a", "pw", fast);
    const b = await lockFile(data, "a", "pw", fast);
    expect(a).not.toEqual(b);
  });

  it("treats a composed and a decomposed é as the same password", async () => {
    const locked = await lockFile(data, "a", "café", fast);
    expect((await unlockFile(locked, "café")).data).toEqual(data);
  });
});

describe("zip", () => {
  it("knows which files are already compressed", () => {
    expect(isPacked("photo.JPG")).toBe(true);
    expect(isPacked("notes.txt")).toBe(false);
    expect(isPacked("README")).toBe(false);
  });

  it("numbers repeated names", () => {
    expect(uniqueNames(["a.jpg", "A.jpg", "a.jpg", "b"])).toEqual(["a.jpg", "A (2).jpg", "a (3).jpg", "b"]);
  });

  it("reads old DOS names and UTF-8 names", () => {
    expect(decodeName(new Uint8Array([0x43, 0x61, 0x66, 0x82]))).toBe("Café");
    expect(decodeName(new TextEncoder().encode("日本.txt"))).toBe("日本.txt");
  });

  it("makes a zip, then lists and unpacks it", async () => {
    let last = 0;
    const blob = await makeZip(
      [
        { name: "notes.txt", data: new TextEncoder().encode("hello ".repeat(1000)) },
        { name: "photo.jpg", data: bytes(2000) },
        { name: "notes.txt", data: new TextEncoder().encode("second") },
      ],
      (p) => (last = p),
    );
    expect(last).toBe(100);
    const entries = await openZip(new Uint8Array(await blob.arrayBuffer()));
    expect(entries.map((e) => [e.path, e.size])).toEqual([
      ["notes (2).txt", 6],
      ["notes.txt", 6000],
      ["photo.jpg", 2000],
    ]);
    expect(await entries[0].file.async("string")).toBe("second");
    // Stored, not deflated: the jpg's bytes appear as they are.
    const raw = new Uint8Array(await blob.arrayBuffer());
    const needle = bytes(2000).subarray(0, 64).join(",");
    expect(raw.join(",")).toContain(needle);
  });

  it("explains broken and locked zips", async () => {
    await expect(openZip(new TextEncoder().encode("not a zip"))).rejects.toMatchObject({ reason: "broken" });
    const z = new JSZip();
    z.file("a.txt", "x");
    const ok = new Uint8Array(await z.generateAsync({ type: "uint8array" }));
    // Set the "encrypted" flag on the file's local and central headers.
    const flagged = ok.slice();
    for (let i = 0; i < flagged.length - 4; i++) {
      if (flagged[i] === 0x50 && flagged[i + 1] === 0x4b && flagged[i + 2] === 3 && flagged[i + 3] === 4) flagged[i + 6] |= 1;
      if (flagged[i] === 0x50 && flagged[i + 1] === 0x4b && flagged[i + 2] === 1 && flagged[i + 3] === 2) flagged[i + 8] |= 1;
    }
    await expect(openZip(flagged)).rejects.toBeInstanceOf(ZipError);
    await expect(openZip(flagged)).rejects.toMatchObject({ reason: "encrypted" });
  });
});
