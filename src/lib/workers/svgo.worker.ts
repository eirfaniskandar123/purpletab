/// <reference lib="webworker" />
import { optimize } from "svgo/browser";
import { type SvgOptions, svgoConfig } from "../design/svg-config";

self.onmessage = (e: MessageEvent<{ id: number; text: string; options: SvgOptions }>) => {
  const { id, text, options } = e.data;
  try {
    self.postMessage({ id, ok: true, svg: optimize(text, svgoConfig(options)).data });
  } catch {
    self.postMessage({ id, ok: false });
  }
};
// The page starts timing a file only once the worker has loaded.
self.postMessage({ ready: true });
