import type { Loaded } from "./models";

/** The jobs a worker can do. Each one runs a model once (or, for a voice, once for every 10 ms of sound). */
export type Task =
  | { kind: "upscale"; rgba: Uint8ClampedArray; w: number; h: number; crop: [number, number, number, number] }
  | { kind: "find"; rgba: Uint8ClampedArray; w: number; h: number }
  | { kind: "read"; rgba: Uint8ClampedArray; w: number }
  | { kind: "voice"; sound: Float32Array; skip: number; take: number };

/** The visitor pressed Cancel, or left. */
export class Stopped extends Error {}
/** The AI itself stopped, nearly always because memory ran out. */
export class AiFailed extends Error {}

interface Waiting {
  task: Task;
  move: Transferable[];
  onPart?: (done: number) => void;
  ok: (v: never) => void;
  no: (e: Error) => void;
}

/** How many copies of the AI to run side by side. Each needs its own memory, so phones and small computers get one. */
export function helpers(): number {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (small()) return 1;
  return Math.max(1, Math.min(3, (nav.hardwareConcurrency || 2) - 1));
}
/** A phone, a tablet, or a computer with little memory. */
export function small(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return window.matchMedia("(pointer: coarse)").matches || (nav.deviceMemory ?? 8) < 4;
}

/** A few workers with the same models, taking jobs from one queue. */
export class Pool {
  private workers: Worker[] = [];
  private idle: Worker[] = [];
  private queue: Waiting[] = [];
  private busy = new Map<Worker, Waiting>();
  private over: Error | null = null;

  get size() {
    return this.workers.length;
  }

  static async open(files: Loaded, count: number): Promise<Pool> {
    const pool = new Pool();
    try {
      await Promise.all(Array.from({ length: count }, () => pool.add(files)));
      return pool;
    } catch (e) {
      pool.close();
      throw e;
    }
  }

  private add(files: Loaded): Promise<void> {
    const w = new Worker(new URL("../workers/ai.worker.ts", import.meta.url));
    this.workers.push(w);
    return new Promise((ok, no) => {
      w.onerror = (e) => {
        e.preventDefault();
        this.fail(new AiFailed(e.message || "The AI stopped."));
        no(new AiFailed("The AI couldn't start."));
      };
      w.onmessage = ({ data }) => {
        if (data.ready) {
          this.idle.push(w);
          this.next();
          return ok();
        }
        const job = this.busy.get(w);
        if (data.error) {
          no(new AiFailed(data.error));
          return this.fail(new AiFailed(data.error));
        }
        if (!job) return;
        if (data.part !== undefined) return job.onPart?.(data.part);
        this.busy.delete(w);
        this.idle.push(w);
        job.ok(data.result as never);
        this.next();
      };
      // Each worker gets its own copy: the page keeps one for the next time.
      w.postMessage({ engine: files.engine, models: files.models });
    });
  }

  /** Puts a job in the queue. `move` lists the buffers to hand over instead of copying. */
  run<T>(task: Task, move: Transferable[] = [], onPart?: (done: number) => void): Promise<T> {
    if (this.over) return Promise.reject(this.over);
    return new Promise<T>((ok, no) => {
      this.queue.push({ task, move, onPart, ok: ok as (v: never) => void, no });
      this.next();
    });
  }

  private next() {
    while (this.idle.length && this.queue.length) {
      const w = this.idle.pop()!;
      const job = this.queue.shift()!;
      this.busy.set(w, job);
      w.postMessage(job.task, job.move);
    }
  }

  private fail(e: Error) {
    if (this.over) return;
    this.over = e;
    for (const w of this.workers) w.terminate();
    const all = [...this.busy.values(), ...this.queue];
    this.busy.clear();
    this.queue = [];
    for (const j of all) j.no(e);
  }

  /** Stops everything at once and gives the memory back. Jobs still waiting end with Stopped. */
  close() {
    this.fail(new Stopped());
  }

  get closed() {
    return !!this.over;
  }
}

/** "about 40 seconds left", from how the first pieces went on this very device. Nothing until there's something to go by. */
export class Clock {
  private from = 0;
  private at = 0;
  constructor(private now: () => number = () => performance.now()) {}

  /** `done` is 0 to 1. */
  left(done: number): string {
    const t = this.now();
    if (!this.from) {
      this.from = t;
      this.at = done;
      return "";
    }
    const spent = (t - this.from) / 1000;
    if (done - this.at < 0.02 || spent < 1.5) return "";
    return timeLeft((spent / (done - this.at)) * (1 - done));
  }
}

export function timeLeft(seconds: number): string {
  if (seconds > 90) return `about ${Math.round(seconds / 60)} minutes left`;
  return `about ${Math.max(5, Math.ceil(seconds / 5) * 5)} seconds left`;
}
