// @ts-check
/**
 * Copies the in-browser AI engine (onnxruntime-web, MIT) into public/ai/ort-<version>/, so the site serves it itself:
 * nothing loads from another site, and the photo never leaves the device. The folder name has the version in it, so
 * the files can be cached for a year. Run by `npm run build` and `npm run dev`; the copies are not committed.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = join(root, "node_modules", "onnxruntime-web");
const { version } = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
const FILES = ["ort.wasm.min.js", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

const ai = join(root, "public", "ai");
const out = join(ai, `ort-${version}`);
// Remove copies of older versions, so they aren't published.
if (existsSync(ai)) for (const d of readdirSync(ai)) if (d.startsWith("ort-") && d !== `ort-${version}`) rmSync(join(ai, d), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of FILES) copyFileSync(join(pkg, "dist", f), join(out, f));
console.log(`Copied onnxruntime-web ${version} to public/ai/ort-${version}/`);
