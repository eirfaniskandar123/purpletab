import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RunResult, WorkerReply } from "./regex-run";

/** A worker the test answers for. */
class FakeWorker extends EventTarget {
  static all: FakeWorker[] = [];
  asked: { id: number; pattern: string }[] = [];
  ended = false;
  constructor() {
    super();
    FakeWorker.all.push(this);
  }
  postMessage(m: { id: number; pattern: string }) {
    this.asked.push(m);
  }
  terminate() {
    this.ended = true;
  }
  say(data: WorkerReply) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
}
const FOUND: RunResult = { ok: true, matches: [], more: false, replaced: null };
let runRegex: (typeof import("./regex-run"))["runRegex"];

beforeEach(async () => {
  FakeWorker.all = [];
  vi.useFakeTimers();
  vi.stubGlobal("window", {});
  vi.stubGlobal("Worker", FakeWorker);
  vi.resetModules();
  ({ runRegex } = await import("./regex-run"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("running a regex in the worker", () => {
  it("doesn't count loading as the pattern's time", async () => {
    const r = runRegex("a", "g", "a", null);
    const [w] = FakeWorker.all;
    vi.advanceTimersByTime(10_000);
    w.say({ id: w.asked[0].id, started: true });
    vi.advanceTimersByTime(1000);
    w.say({ id: w.asked[0].id, ...FOUND });
    expect(await r).toMatchObject({ ok: true });
    expect(w.ended).toBe(false);
  });

  it("stops a pattern that runs too long, then runs the newest one in a new worker with its own time", async () => {
    const slow = runRegex("(a+)+$", "g", "aaa!", null);
    const [w] = FakeWorker.all;
    w.say({ id: w.asked[0].id, started: true });
    const skipped = runRegex("b", "g", "b", null);
    const newest = runRegex("c", "g", "c", null);
    expect(await skipped).toBeNull();
    expect(w.asked).toHaveLength(1);
    vi.advanceTimersByTime(1500);
    expect(await slow).toMatchObject({ ok: false, slow: true });
    expect(w.ended).toBe(true);
    const w2 = FakeWorker.all[1];
    expect(w2.asked.map((m) => m.pattern)).toEqual(["c"]);
    vi.advanceTimersByTime(5000);
    w2.say({ id: w2.asked[0].id, started: true });
    w2.say({ id: w2.asked[0].id, ...FOUND });
    expect(await newest).toMatchObject({ ok: true });
  });

  it("says so when the worker can't load, and tries again next time", async () => {
    const r = runRegex("a", "g", "a", null);
    FakeWorker.all[0].dispatchEvent(new Event("error"));
    expect(await r).toMatchObject({ ok: false, error: expect.stringContaining("couldn't load") });
    void runRegex("a", "g", "a", null);
    expect(FakeWorker.all).toHaveLength(2);
  });
});
