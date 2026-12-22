// @ts-check
/**
 * Copies what the Equation editor needs into public/vendor, so the site serves it itself:
 * - MathJax (Apache-2.0): only the LaTeX reader and the SVG writer, without its menu and speech parts.
 * - MathJax's New Computer Modern shapes (Apache-2.0). The common ones are in svg.js. The rest load when an equation uses them.
 * - MathLive's fonts (MIT), for the box people type in.
 * The folder names have the versions in them, so the files can be cached for a year. Run by `npm run build` and
 * `npm run dev`; the copies are not committed.
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = (/** @type {string[]} */ ...p) => join(root, "node_modules", ...p);
const vendor = join(root, "public", "vendor");
const version = (/** @type {string} */ pkg) => JSON.parse(readFileSync(nm(pkg, "package.json"), "utf8")).version;

const mj = `mathjax-${version("mathjax")}`;
const ml = `mathlive-${version("mathlive")}`;
// Remove copies of older versions, so they aren't published.
if (existsSync(vendor)) for (const d of readdirSync(vendor)) if (/^math(jax|live)-/.test(d) && d !== mj && d !== ml) rmSync(join(vendor, d), { recursive: true, force: true });

const out = join(vendor, mj);
mkdirSync(join(out, "input", "tex"), { recursive: true });
mkdirSync(join(out, "output"), { recursive: true });
mkdirSync(join(out, "font"), { recursive: true });
for (const f of ["core.js", "loader.js", "startup.js", "input/tex.js", "output/svg.js", "LICENSE"]) copyFileSync(nm("mathjax", f), join(out, f === "LICENSE" ? "LICENSE.txt" : f));
cpSync(nm("mathjax", "input", "tex", "extensions"), join(out, "input", "tex", "extensions"), { recursive: true });
copyFileSync(nm("@mathjax", "mathjax-newcm-font", "svg.js"), join(out, "font", "svg.js"));
cpSync(nm("@mathjax", "mathjax-newcm-font", "svg"), join(out, "font", "svg"), { recursive: true });

const box = join(vendor, ml);
mkdirSync(box, { recursive: true });
cpSync(nm("mathlive", "fonts"), join(box, "fonts"), { recursive: true });
copyFileSync(nm("mathlive", "LICENSE.txt"), join(box, "LICENSE.txt"));
// Declared as CSS, so the browser loads only the fonts an equation uses.
writeFileSync(join(box, "fonts.css"), readFileSync(nm("mathlive", "mathlive-fonts.css"), "utf8").replaceAll('font-display:"swap"', "font-display:swap"));

const paths = `// Written by scripts/copy-math-files.mjs. Where the Equation editor finds its files in public/vendor.\nexport const MATHJAX = "/vendor/${mj}";\nexport const MATHLIVE = "/vendor/${ml}";\n`;
const file = join(root, "src", "lib", "research", "math-assets.ts");
if (!existsSync(file) || readFileSync(file, "utf8").replace(/\r\n/g, "\n") !== paths) writeFileSync(file, paths);
console.log(`Copied ${mj} and ${ml} fonts to public/vendor`);
