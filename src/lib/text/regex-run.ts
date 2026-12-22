import { findMatches, type Match } from "./regex";

/**
 * Run a regex in a worker, and stop it if it takes too long (a pattern like (a+)+$ can run for minutes).
 * The time counts from when the worker starts on the pattern, so a slow download or a busy computer isn't blamed on it.
 * One pattern runs at a time. While it does, only the newest one waits.
 * Falls back to running here when workers aren't there (tests, very old browsers).
 */

export type RunResult = { ok: true; matches: Match[]; more: boolean; replaced: string | null } | { ok: false; error: string; slow?: boolean };
/** What the worker sends: first that it started, then the answer. */
export type WorkerReply = { id: number } & ({ started: true } | RunResult);

interface Job {
  pattern: string;
  flags: string;
  text: string;
  replacement: string | null;
  timeout: number;
  /** Null when a newer pattern took its place before it started. */
  done: (r: RunResult | null) => void;
}

/** How long the worker may take to load. */
const LOAD_LIMIT = 30_000;

let worker: Worker | null = null;
let nextId = 1;
let running = false;
let waiting: Job | null = null;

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

function runHere({ pattern, flags, text, replacement }: Job): RunResult {
  try {
    const found = findMatches(pattern, flags, text);
    return { ok: true, ...found, replaced: replacement === null ? null : text.replace(new RegExp(pattern, flags), replacement) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

function next() {
  if (running || !waiting) return;
  const job = waiting;
  waiting = null;
  const w = getWorker();
  if (!w) return job.done(runHere(job));

  running = true;
  const id = nextId++;
  const finish = (r: RunResult, stop = false) => {
    clearTimeout(timer);
    w.removeEventListener("message", onMessage);
    w.removeEventListener("error", onError);
    if (stop) {
      w.terminate();
      worker = null;
    }
    running = false;
    job.done(r);
    next();
  };
  const onError = () => finish({ ok: false, error: "The tester couldn't load. Check your connection, then reload the page." }, true);
  const onMessage = (e: MessageEvent<WorkerReply>) => {
    if (e.data.id !== id) return;
    if (!("started" in e.data)) return finish(e.data);
    clearTimeout(timer);
    timer = setTimeout(() => finish({ ok: false, slow: true, error: "This pattern takes too long on this text, so it was stopped. Nested repeats like (a+)+ are the usual cause." }, true), job.timeout);
  };
  let timer = setTimeout(onError, LOAD_LIMIT);
  w.addEventListener("message", onMessage);
  w.addEventListener("error", onError);
  w.postMessage({ id, pattern: job.pattern, flags: job.flags, text: job.text, replacement: job.replacement });
}

export function runRegex(pattern: string, flags: string, text: string, replacement: string | null, timeout = 1500): Promise<RunResult | null> {
  return new Promise((done) => {
    waiting?.done(null);
    waiting = { pattern, flags, text, replacement, timeout, done };
    next();
  });
}
