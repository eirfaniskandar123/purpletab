import { findMatches, type Match } from "./regex";

/**
 * Run a regex in a worker, and stop it if it takes too long (a pattern like (a+)+$ can run for minutes).
 * Falls back to running here when workers aren't there (tests, very old browsers).
 */

export type RunResult = { ok: true; matches: Match[]; more: boolean; replaced: string | null } | { ok: false; error: string; slow?: boolean };

let worker: Worker | null = null;
let nextId = 1;

function getWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (!worker) {
    try {
      worker = new Worker(new URL("../workers/regex.worker.ts", import.meta.url), { type: "module" });
    } catch {
      worker = null;
    }
  }
  return worker;
}

export function runRegex(pattern: string, flags: string, text: string, replacement: string | null, timeout = 1500): Promise<RunResult> {
  const w = getWorker();
  if (!w) {
    try {
      const found = findMatches(pattern, flags, text);
      return Promise.resolve({ ok: true, ...found, replaced: replacement === null ? null : text.replace(new RegExp(pattern, flags), replacement) });
    } catch (e) {
      return Promise.resolve({ ok: false, error: (e as Error).message });
    }
  }
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      w.terminate();
      worker = null;
      resolve({ ok: false, slow: true, error: "This pattern takes too long on this text, so it was stopped. Nested repeats like (a+)+ are the usual cause." });
    }, timeout);
    const onMessage = (e: MessageEvent<{ id: number } & RunResult>) => {
      if (e.data.id !== id) return;
      clearTimeout(timer);
      w.removeEventListener("message", onMessage);
      resolve(e.data);
    };
    w.addEventListener("message", onMessage);
    w.postMessage({ id, pattern, flags, text, replacement });
  });
}
