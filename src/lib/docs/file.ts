/**
 * A document saved as a file (.localtab-doc): a ZIP with document.json and the original pictures.
 * Opening one treats it as untrusted: the JSON is checked by cleanDoc, pictures must really be
 * pictures, and sizes are capped before anything is unpacked.
 */
import { sniffBytes } from "@/lib/image/sniff";
import { cleanDoc, type Doc, picsOf } from "./model";

export const DOC_EXT = ".localtab-doc";
const KIND = "localtab-doc";
const MAX_FILE = 300 * 1024 * 1024;
const MAX_JSON = 20 * 1024 * 1024;
const MAX_PIC = 60 * 1024 * 1024;
const MAX_TOTAL = 600 * 1024 * 1024;

export interface FilePic {
  id: string;
  bytes: Uint8Array;
  type: string;
  w: number;
  h: number;
}

export async function packDoc(doc: Doc, pics: Map<string, { blob: Blob; w: number; h: number }>): Promise<Blob> {
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  const list: { id: string; w: number; h: number }[] = [];
  for (const id of new Set(picsOf(doc))) {
    const p = pics.get(id);
    if (!p) continue;
    zip.file(`pictures/${id}`, new Uint8Array(await p.blob.arrayBuffer()), { compression: "STORE" });
    list.push({ id, w: p.w, h: p.h });
  }
  zip.file("document.json", JSON.stringify({ kind: KIND, version: 1, doc, pictures: list }));
  return zip.generateAsync({ type: "blob", mimeType: "application/zip", compression: "DEFLATE" });
}

export class DocFileError extends Error {}

const sizeOf = (f: unknown) => (f as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;

/** Reads a saved document. Throws DocFileError with a message to show when the file can't be used. */
export async function unpackDoc(bytes: Uint8Array): Promise<{ doc: Doc; pics: FilePic[] }> {
  if (bytes.length > MAX_FILE) throw new DocFileError("This file is too big to be a saved document.");
  const { default: Zip } = await import("jszip");
  let zip: Awaited<ReturnType<typeof Zip.loadAsync>>;
  try {
    zip = await Zip.loadAsync(bytes);
  } catch {
    throw new DocFileError("This isn't a saved document. Open a file saved from the Docs builder.");
  }
  const main = zip.file("document.json");
  if (!main) throw new DocFileError("This isn't a saved document. Open a file saved from the Docs builder.");
  if (sizeOf(main) > MAX_JSON) throw new DocFileError("This document is too big to open.");
  let raw: unknown;
  try {
    raw = JSON.parse(await main.async("string"));
  } catch {
    throw new DocFileError("This saved document is damaged and can't be read.");
  }
  const o = (raw ?? {}) as Record<string, unknown>;
  if (o.kind !== KIND) throw new DocFileError("This isn't a saved document. Open a file saved from the Docs builder.");
  const doc = cleanDoc(o.doc);
  if (!doc) throw new DocFileError("This saved document is damaged and can't be read.");

  const sizes = new Map<string, { w: number; h: number }>();
  for (const p of Array.isArray(o.pictures) ? o.pictures : []) {
    const q = (p ?? {}) as Record<string, unknown>;
    const w = Number(q.w);
    const h = Number(q.h);
    if (typeof q.id === "string" && w > 0 && h > 0 && w <= 16000 && h <= 16000) sizes.set(q.id, { w: Math.round(w), h: Math.round(h) });
  }
  const pics: FilePic[] = [];
  let total = 0;
  for (const id of new Set(picsOf(doc))) {
    const f = zip.file(`pictures/${id}`);
    const size = sizes.get(id);
    if (!f || !size) continue;
    const n = sizeOf(f);
    if (n > MAX_PIC || total + n > MAX_TOTAL) throw new DocFileError("The pictures in this document are too big to open.");
    const b = await f.async("uint8array");
    total += b.length;
    if (b.length > MAX_PIC || total > MAX_TOTAL) throw new DocFileError("The pictures in this document are too big to open.");
    const type = sniffBytes(b.subarray(0, 64));
    if (type && type !== "image/heic") pics.push({ id, bytes: b, type, ...size });
  }
  // A picture that's missing or isn't a picture leaves an empty screenshot block.
  const ok = new Set(pics.map((p) => p.id));
  for (const pg of doc.pages)
    pg.blocks = pg.blocks.map((b) => (b.t === "shot" && b.pic && !ok.has(b.pic) ? { ...b, pic: null, marks: null } : b));
  return { doc, pics };
}
