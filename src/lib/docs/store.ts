/**
 * Documents and their pictures, kept in this browser (IndexedDB). Pictures are stored once, as the
 * original file, and documents point at them by id. Nothing leaves the device.
 */
import { cleanDoc, type Doc, picsOf, uid } from "./model";

const DB = "localtab-docs";
const VERSION = 1;

export interface DocSummary {
  id: string;
  title: string;
  edited: number;
  pages: number;
}

export interface StoredPic {
  id: string;
  blob: Blob;
  w: number;
  h: number;
}

let opening: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((ok, no) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("docs")) d.createObjectStore("docs", { keyPath: "id" });
      if (!d.objectStoreNames.contains("pics")) d.createObjectStore("pics", { keyPath: "id" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => {
      opening = null;
      no(r.error ?? new Error("storage unavailable"));
    };
  });
  return opening;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

async function store(name: "docs" | "pics", mode: IDBTransactionMode) {
  return (await db()).transaction(name, mode).objectStore(name);
}

export async function listDocs(): Promise<DocSummary[]> {
  const all = (await req((await store("docs", "readonly")).getAll())) as unknown[];
  return all
    .map(cleanDoc)
    .filter((d): d is Doc => !!d)
    .map((d) => ({ id: d.id, title: d.title, edited: d.edited, pages: d.pages.length }))
    .sort((a, b) => b.edited - a.edited);
}

export async function loadDoc(id: string): Promise<Doc | null> {
  return cleanDoc(await req((await store("docs", "readonly")).get(id)));
}

export async function saveDoc(doc: Doc): Promise<void> {
  await req((await store("docs", "readwrite")).put(structuredClone(doc)));
}

/** Deletes a document and the pictures only it used. */
export async function deleteDoc(id: string): Promise<void> {
  const gone = await loadDoc(id);
  await req((await store("docs", "readwrite")).delete(id));
  if (!gone) return;
  const others = (await req((await store("docs", "readonly")).getAll())) as unknown[];
  const used = new Set(others.map(cleanDoc).flatMap((d) => (d ? picsOf(d) : [])));
  const pics = await store("pics", "readwrite");
  for (const p of picsOf(gone)) if (!used.has(p)) pics.delete(p);
}

export async function putPic(blob: Blob, w: number, h: number, id = uid()): Promise<string> {
  await req((await store("pics", "readwrite")).put({ id, blob, w, h } satisfies StoredPic));
  return id;
}

export async function getPic(id: string): Promise<StoredPic | null> {
  const v = (await req((await store("pics", "readonly")).get(id))) as StoredPic | undefined;
  return v && v.blob instanceof Blob ? v : null;
}

/** Pictures no document points at any more (deleted blocks), taken out. */
export async function tidyPics(): Promise<void> {
  const docs = ((await req((await store("docs", "readonly")).getAll())) as unknown[]).map(cleanDoc);
  const used = new Set(docs.flatMap((d) => (d ? picsOf(d) : [])));
  const pics = await store("pics", "readwrite");
  const keys = (await req(pics.getAllKeys())) as string[];
  for (const k of keys) if (!used.has(k)) pics.delete(k);
}

const LAST = "localtab:docs-last";
export const lastDocId = () => {
  try {
    return localStorage.getItem(LAST);
  } catch {
    return null;
  }
};
export const setLastDocId = (id: string) => {
  try {
    localStorage.setItem(LAST, id);
  } catch {
    /* fine without */
  }
};
