import { describe, expect, it, vi } from "vitest";
import { isStaleBuildError, reloadOnce } from "./stale-build";

function memory(): Pick<Storage, "getItem" | "setItem"> {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe("isStaleBuildError", () => {
  it("knows the messages browsers and webpack give for a missing code file", () => {
    const named = Object.assign(new Error("x"), { name: "ChunkLoadError" });
    expect(isStaleBuildError(named)).toBe(true);
    expect(isStaleBuildError(new Error("Loading chunk 4821 failed.\n(error: https://localtab.cc/_next/static/chunks/4821.js)"))).toBe(true);
    expect(isStaleBuildError(new Error("Loading CSS chunk 77 failed."))).toBe(true);
    expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://localtab.cc/x.js"))).toBe(true);
    expect(isStaleBuildError(new TypeError("error loading dynamically imported module"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Importing a module script failed."))).toBe(true);
  });

  it("leaves other errors alone", () => {
    expect(isStaleBuildError(new Error("Cannot read properties of undefined (reading 'pages')"))).toBe(false);
    expect(isStaleBuildError(null)).toBe(false);
    expect(isStaleBuildError("Loading chunk 1 failed")).toBe(false);
  });
});

describe("reloadOnce", () => {
  it("reloads, then not again within 30 seconds, then again later", () => {
    const storage = memory();
    const reload = vi.fn();
    expect(reloadOnce(storage, reload, 1_000_000)).toBe(true);
    expect(reloadOnce(storage, reload, 1_010_000)).toBe(false);
    expect(reloadOnce(storage, reload, 1_040_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("doesn't reload when storage is blocked, so it can't loop", () => {
    const reload = vi.fn();
    const blocked = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => {} };
    expect(reloadOnce(blocked, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
