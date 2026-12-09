/**
 * Makes solid versions of Lucide's icons for the Icons page: the same drawing with its closed shapes
 * filled, and the details inside them cut out. Reads public/lucide/lucide-<version>.json and needs
 * Playwright's Chromium, which measures the shapes. Icons made of lines only (arrows, check, plus)
 * have no solid.
 *
 *   node scripts/gen-solid-icons.mjs              writes public/lucide/solid-<version>.json and src/lib/icons/solid-meta.ts
 *   node scripts/gen-solid-icons.mjs --stats      counts the candidates and why the rest were left out
 *   node scripts/gen-solid-icons.mjs --sheets DIR draws contact sheets of the candidates into DIR, to check by eye
 *
 * scripts/solid-icons.json lists the icons checked by eye and the ones to leave out ("skip"). A
 * candidate that isn't in "checked" is new (a newer Lucide): the script says so, and still skips it.
 * Run this after scripts/gen-icon-library.mjs, which replaces the whole public/lucide folder.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const meta = readFileSync("src/lib/icons/meta.ts", "utf8");
const version = /version: "([\d.]+)"/.exec(meta)[1];
const library = JSON.parse(readFileSync(`public/lucide/lucide-${version}.json`, "utf8"));
const names = new Set(library.icons.map((i) => i[0]));
const curated = existsSync("scripts/solid-icons.json") ? JSON.parse(readFileSync("scripts/solid-icons.json", "utf8")) : { checked: [], skip: [] };

/** Runs in the browser: for each icon, what to fill, what to cut out and what stays a line. */
function measure(icons) {
  const NS = "http://www.w3.org/2000/svg";
  const host = document.createElementNS(NS, "svg");
  host.setAttribute("viewBox", "0 0 24 24");
  document.body.append(host);
  const STEP = 0.5;
  const grid = [];
  for (let y = STEP / 2; y < 24; y += STEP) for (let x = STEP / 2; x < 24; x += STEP) grid.push(new DOMPoint(x, y));
  const out = {};
  for (const [name, inner] of icons) {
    host.innerHTML = inner;
    const els = [...host.children];
    const info = els.map((el) => {
      const tag = el.tagName;
      const d = el.getAttribute("d") || "";
      let closed = ["circle", "rect", "ellipse", "polygon"].includes(tag) || (tag === "path" && /[zZ]/.test(d));
      const len = el.getTotalLength();
      if (!closed && len > 0 && ["path", "polyline"].includes(tag)) {
        const a = el.getPointAtLength(0);
        const b = el.getPointAtLength(len);
        closed = Math.hypot(a.x - b.x, a.y - b.y) < 0.05;
      }
      const inside = grid.filter((p) => el.isPointInFill(p));
      return { el, tag, closed, len, area: inside.length * STEP * STEP, inside };
    });
    const bodies = [];
    const reasons = [];
    // Biggest closed shapes first. One that sits inside a bigger body is a detail of it.
    for (const e of info.filter((i) => i.closed && i.area >= 12).sort((a, b) => b.area - a.area)) {
      const within = e.inside.length && e.inside.filter((p) => bodies.some((b) => b.el.isPointInFill(p))).length / e.inside.length;
      if (within < 0.85) bodies.push(e);
    }
    if (!bodies.length) {
      out[name] = { reason: "nothing to fill" };
      continue;
    }
    // A path left open still fills if it's roughly a solid shape once closed (the shoulders of a user).
    for (const e of info) {
      if (bodies.includes(e) || e.closed || e.tag !== "path" || e.area < 12) continue;
      const b = e.el.getBBox();
      if (e.area / Math.max(1, b.width * b.height) >= 0.3 && !bodies.some((x) => e.inside.length && e.inside.filter((p) => x.el.isPointInFill(p)).length / e.inside.length >= 0.85)) bodies.push(e);
    }
    const cut = [];
    const lines = [];
    let ambiguous = 0;
    for (const e of info) {
      if (bodies.includes(e)) continue;
      let hit = 0;
      const n = 14;
      for (let k = 0; k <= n; k++) {
        const p = e.el.getPointAtLength((e.len * k) / n);
        if (bodies.some((b) => b.el.isPointInFill(p))) hit++;
      }
      const share = hit / (n + 1);
      if (share >= 0.85) cut.push(e);
      else if (share <= 0.15) lines.push(e);
      else ambiguous++;
    }
    const bodyPoints = new Set();
    bodies.forEach((b) => b.inside.forEach((p) => bodyPoints.add(p)));
    let cutArea = 0;
    for (const p of bodyPoints) {
      for (const c of cut) {
        c.el.setAttribute("stroke-width", "2.4");
        if (c.el.isPointInStroke(p)) {
          cutArea++;
          break;
        }
      }
    }
    const coverage = bodyPoints.size ? cutArea / bodyPoints.size : 0;
    const text = (e) => e.el.outerHTML.replace(/ xmlns="[^"]*"/g, "").replace(/\s*stroke-width="2.4"/, "").replace(/><\/\w+>$/, "/>");
    out[name] = { bodies: bodies.map(text), cut: cut.map(text), lines: lines.map(text), ambiguous, coverage: Math.round(coverage * 100) / 100, area: bodyPoints.size * STEP * STEP };
  }
  return out;
}

/** The finished solid's inner markup: filled bodies, cut-outs through a mask, loose lines as strokes. */
function solidInner(name, m) {
  const id = `ui-m-${name}`;
  const own = 'fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"';
  const mask = m.cut.length ? `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><g fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${m.cut.join("")}</g></mask>` : "";
  const bodies = `<g ${own}${m.cut.length ? ` mask="url(#${id})"` : ""}>${m.bodies.join("")}</g>`;
  const lines = m.lines.length ? `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${m.lines.join("")}</g>` : "";
  return (mask + bodies + lines).replace(/ \/>/g, "/>");
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<body></body>");
const measured = await page.evaluate(measure, library.icons.map((i) => [i[0], i[1]]));

const skipped = new Map();
const candidates = {};
for (const [name, m] of Object.entries(measured)) {
  const why = m.reason ?? (m.ambiguous ? "a detail crosses the edge" : m.coverage > 0.45 ? "too much cut away" : m.area < 40 ? "too small" : null);
  if (why) skipped.set(why, (skipped.get(why) ?? 0) + 1);
  else if (names.has(`${name}-solid`)) throw new Error(`${name}-solid is already a Lucide name`);
  else candidates[name] = { ...m, inner: solidInner(name, m) };
}

const args = process.argv.slice(2);
if (args[0] === "--stats") {
  console.log(`${Object.keys(candidates).length} candidates from ${library.icons.length} icons. Left out: ${[...skipped].map(([k, v]) => `${v} ${k}`).join(", ")}.`);
  console.log(`checked by eye: ${curated.checked.length}, skipped by eye: ${curated.skip.length}`);
} else if (args[0] === "--names") {
  console.log(JSON.stringify(Object.keys(candidates)));
} else if (args[0] === "--sheets") {
  const dir = args[1];
  mkdirSync(dir, { recursive: true });
  const sheetPage = await browser.newPage({ viewport: { width: 980, height: 900 }, deviceScaleFactor: 2 });
  const list = Object.keys(candidates).filter((n) => !curated.checked.includes(n));
  const per = Number(args[2] ?? 120);
  const svg = (inner, size, solid) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  for (let s = 0; s * per < list.length; s++) {
    const part = list.slice(s * per, (s + 1) * per);
    const cells = part.map((n) => `<div class="c"><div>${svg(library.icons.find((i) => i[0] === n)[1], 24)}${svg(candidates[n].inner, 24)}${svg(candidates[n].inner, 16)}</div><span>${n}</span></div>`).join("");
    await sheetPage.setContent(`<style>body{margin:8px;font:10px sans-serif;color:#111;background:#fff}.g{display:grid;grid-template-columns:repeat(8,118px);gap:4px 4px}.c{height:52px}.c div{display:flex;gap:6px;align-items:center;height:30px}.c span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:116px}</style><div class="g">${cells}</div>`);
    await sheetPage.screenshot({ path: join(dir, `sheet-${String(s + 1).padStart(2, "0")}.png`), fullPage: true });
  }
  console.log(`${list.length} unchecked candidates, ${Math.ceil(list.length / per)} sheets in ${dir}`);
} else {
  const unchecked = Object.keys(candidates).filter((n) => !curated.checked.includes(n));
  if (unchecked.length) console.log(`${unchecked.length} candidates are not checked by eye yet, so they are left out.`);
  const kept = Object.keys(candidates).filter((n) => curated.checked.includes(n) && !curated.skip.includes(n));
  const file = `solid-${version}.json`;
  writeFileSync(join("public", "lucide", file), JSON.stringify({ version, icons: kept.map((n) => [`${n}-solid`, candidates[n].inner]) }));
  writeFileSync(
    join("src", "lib", "icons", "solid-meta.ts"),
    `/* Generated by scripts/gen-solid-icons.mjs from Lucide ${version} (ISC licence). Do not edit by hand. */\nexport const SOLID_LIBRARY = {\n  file: ${JSON.stringify(`/lucide/${file}`)},\n  count: ${kept.length},\n} as const;\n`,
  );
  console.log(`Wrote ${kept.length} solid icons to public/lucide/${file}`);
}
await browser.close();
