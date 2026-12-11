/**
 * Encrypt a file with a password: AES-256-GCM, with the key made from the password by
 * PBKDF2-SHA-256 at 600,000 rounds (OWASP's advice). Every file gets a fresh random salt and IV.
 *
 * File layout (all of it read back by `unlockFile`):
 *   "TABLOCK" · version 1 · rounds (4 bytes) · salt (16) · IV (12)  ← the header, 40 bytes
 *   AES-GCM ciphertext of: name length (2 bytes) · file name (UTF-8) · file bytes
 * The header is passed to AES-GCM as additional data, so changing any byte of it fails the unlock,
 * and the file name is inside the encrypted part, so it stays private too.
 */

export const ROUNDS = 600_000;
export const LOCK_MAX = 500 * 1024 * 1024;
const MAGIC = new TextEncoder().encode("TABLOCK");
const VERSION = 1;
const HEADER = MAGIC.length + 1 + 4 + 16 + 12;

export class LockError extends Error {
  constructor(public reason: "not-locked" | "version" | "wrong") {
    super(reason === "wrong" ? "Wrong password, or the file is damaged." : reason === "version" ? "This file was locked by a newer version of the tool." : "This isn't a locked file.");
  }
}

/** True when the bytes start like a file made by `lockFile`. */
export function isLocked(head: Uint8Array): boolean {
  return head.length >= HEADER && MAGIC.every((b, i) => head[i] === b);
}

async function keyFor(password: string, salt: Uint8Array, rounds: number, use: KeyUsage) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salt as Uint8Array<ArrayBuffer>, iterations: rounds }, base, { name: "AES-GCM", length: 256 }, false, [use]);
}

export async function lockFile(data: Uint8Array, name: string, password: string, rounds = ROUNDS): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const header = new Uint8Array(HEADER);
  header.set(MAGIC, 0);
  header[MAGIC.length] = VERSION;
  new DataView(header.buffer).setUint32(MAGIC.length + 1, rounds);
  header.set(salt, MAGIC.length + 5);
  header.set(iv, MAGIC.length + 21);

  const nameBytes = new TextEncoder().encode(name).slice(0, 1024);
  const plain = new Uint8Array(2 + nameBytes.length + data.length);
  new DataView(plain.buffer).setUint16(0, nameBytes.length);
  plain.set(nameBytes, 2);
  plain.set(data, 2 + nameBytes.length);

  const key = await keyFor(password, salt, rounds, "encrypt");
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: header }, key, plain));
  const out = new Uint8Array(HEADER + sealed.length);
  out.set(header, 0);
  out.set(sealed, HEADER);
  return out;
}

export async function unlockFile(file: Uint8Array, password: string): Promise<{ name: string; data: Uint8Array }> {
  if (!isLocked(file)) throw new LockError("not-locked");
  if (file[MAGIC.length] !== VERSION) throw new LockError("version");
  const header = file.slice(0, HEADER);
  const rounds = new DataView(header.buffer).getUint32(MAGIC.length + 1);
  // A damaged or crafted header could ask for billions of rounds and freeze the page.
  if (rounds < 1000 || rounds > 10_000_000) throw new LockError("wrong");
  const salt = header.slice(MAGIC.length + 5, MAGIC.length + 21);
  const iv = header.slice(MAGIC.length + 21, HEADER);
  const key = await keyFor(password, salt, rounds, "decrypt");
  let plain: Uint8Array;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: header }, key, file.subarray(HEADER) as Uint8Array<ArrayBuffer>));
  } catch {
    throw new LockError("wrong");
  }
  const len = new DataView(plain.buffer).getUint16(0);
  return { name: new TextDecoder().decode(plain.subarray(2, 2 + len)), data: plain.subarray(2 + len) };
}

/** The locked file's name: the original name with .locked added. */
export const lockedName = (name: string) => `${name}.locked`;
