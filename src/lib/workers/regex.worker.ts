/// <reference lib="webworker" />
import { findMatches } from "../text/regex";

interface Request {
  id: number;
  pattern: string;
  flags: string;
  text: string;
  replacement: string | null;
}

self.onmessage = (e: MessageEvent<Request>) => {
  const { id, pattern, flags, text, replacement } = e.data;
  // The time limit counts from here, not from when the page asked.
  self.postMessage({ id, started: true });
  try {
    const found = findMatches(pattern, flags, text);
    const replaced = replacement === null ? null : text.replace(new RegExp(pattern, flags), replacement);
    self.postMessage({ id, ok: true, ...found, replaced });
  } catch (err) {
    self.postMessage({ id, ok: false, error: (err as Error).message });
  }
};
