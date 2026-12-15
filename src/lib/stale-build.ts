/**
 * Each release gives the site's code files new names and removes the old ones. A tab opened before a release still
 * runs the old code, and when it asks for a file it hasn't loaded yet, that file is gone. Loading the page again
 * gets the new release.
 */

/** True for the errors browsers and Next.js give when a code file can't be loaded. */
export function isStaleBuildError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === "ChunkLoadError") return true;
  return (
    typeof message === "string" &&
    /Loading (?:CSS )?chunk \S+ failed|Failed to load chunk|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(message)
  );
}

const KEY = "pt-stale-reload";
/** A second error this soon after a reload means reloading doesn't help. */
const WINDOW_MS = 30_000;

/**
 * Loads the page again, once. Returns false without reloading when it already did so in the last 30 seconds, or when
 * storage is blocked (the reload couldn't be counted and might never stop), so the caller shows a button instead.
 */
export function reloadOnce(storage: Pick<Storage, "getItem" | "setItem"> = sessionStorage, reload = () => location.reload(), now = Date.now()): boolean {
  try {
    const last = Number(storage.getItem(KEY)) || 0;
    if (now - last < WINDOW_MS) return false;
    storage.setItem(KEY, String(now));
  } catch {
    return false;
  }
  reload();
  return true;
}
