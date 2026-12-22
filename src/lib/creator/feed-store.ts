/**
 * The feed plan and its photos, kept in this browser (IndexedDB) so the plan is there next time. Photos are stored
 * once, as the original file, with a small copy for the grid. Nothing leaves the device.
 */
import { cleanPlan, type Plan } from "./feed";

const DB = "localtab-feed";
const KEY = "plan";

export interface FeedPic {
  id: string;
  /** The original file, for the download. */
  file: Blob;
  name: string;
  /** A small copy for the grid. */
  small: Blob;
  /** Width ÷ height. */
  ratio: number;
}

let opening: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  return (opening ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("plan");
      r.result.createObjectStore("pics", { keyPath: "id" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error ?? new Error("storage unavailable"));
  }).catch((e) => {
    opening = null;
    throw e;
  }));
}

/** Runs a change and waits until the browser has really kept it. */
async function change(names: string[], run: (t: IDBTransaction) => void): Promise<void> {
  const t = (await db()).transaction(names, "readwrite");
  await new Promise<void>((ok, no) => {
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => no(t.error ?? new Error("not saved"));
    run(t);
  });
}
async function read<T>(name: string, get: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const s = (await db()).transaction(name, "readonly").objectStore(name);
  return new Promise((ok, no) => {
    const r = get(s);
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => no(r.error);
  });
}

export async function loadPlan(today: string): Promise<{ plan: Plan; pics: FeedPic[] } | null> {
  const plan = cleanPlan(await read("plan", (s) => s.get(KEY)), today);
  if (!plan) return null;
  const all = (await read<unknown[]>("pics", (s) => s.getAll())) as Partial<FeedPic>[];
  const pics = all.filter((p): p is FeedPic => typeof p?.id === "string" && p.file instanceof Blob && p.small instanceof Blob && typeof p.name === "string" && typeof p.ratio === "number");
  const have = new Set(pics.map((p) => p.id));
  // A photo that went missing leaves an empty spot, with its caption.
  return { plan: { ...plan, posts: plan.posts.map((p) => (p.pic && !have.has(p.pic) ? { ...p, pic: null } : p)) }, pics };
}

/** Saves the plan and any new photos together, and drops photos the plan no longer uses. */
export function savePlan(plan: Plan, fresh: FeedPic[]): Promise<void> {
  const used = new Set(plan.posts.map((p) => p.pic));
  return change(["plan", "pics"], (t) => {
    t.objectStore("plan").put(plan, KEY);
    const pics = t.objectStore("pics");
    for (const p of fresh) if (used.has(p.id)) pics.put(p);
    const keys = pics.getAllKeys();
    keys.onsuccess = () => {
      for (const k of keys.result) if (!used.has(k as string)) pics.delete(k);
    };
  });
}

export const clearPlan = () =>
  change(["plan", "pics"], (t) => {
    t.objectStore("plan").clear();
    t.objectStore("pics").clear();
  });
