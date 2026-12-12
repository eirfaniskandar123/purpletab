// Regenerate src/app/favicon.ico (16/32/48), src/app/apple-icon.png and the app icons in public/icons.
// The mark is the one in src/lib/logo.ts and src/app/icon.svg, light on a carbon tile so it shows on any background.
// Usage: node scripts/make-icons.mjs. Bump VERSION in public/sw.js after, so people who installed the app get the new icons.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const outDir = "src/app";
const CARBON = "#0f1115";
// Cropped to the mark itself (5 to 29 across, 3 to 28 down), so it sits in the middle of the tile.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="4.5 3 25 25">
  <path d="M8 6V19.5A5.5 5.5 0 0 0 13.5 25H26" fill="none" stroke="#f4f5f7" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="15" y="4.5" width="13" height="13" rx="4" fill="#ff6b2c"/>
</svg>`;
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
const page = await browser.newPage();
const pngs = await page.evaluate(
  async ({ svg, CARBON }) => {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    /** A carbon tile with the mark centred. radius 0 is full bleed; share is how much of the tile the mark fills. */
    const tile = (size, radius, share) => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const x = c.getContext("2d");
      x.fillStyle = CARBON;
      x.beginPath();
      x.roundRect(0, 0, size, size, size * radius);
      x.fill();
      const mark = Math.round(size * share);
      const at = Math.round((size - mark) / 2);
      x.drawImage(img, at, at, mark, mark);
      return c.toDataURL("image/png").split(",")[1];
    };
    return {
      16: tile(16, 0.2, 0.75),
      32: tile(32, 0.2, 0.72),
      48: tile(48, 0.2, 0.7),
      // iOS rounds the corners itself.
      180: tile(180, 0, 0.56),
      icon192: tile(192, 0.22, 0.58),
      icon512: tile(512, 0.22, 0.58),
      // Android may crop this one to a circle: the mark stays inside the 80% safe zone.
      mask512: tile(512, 0, 0.48),
    };
  },
  { svg, CARBON },
);
await browser.close();

const buf = (k) => Buffer.from(pngs[k], "base64");
writeFileSync(`${outDir}/apple-icon.png`, buf(180));
mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", buf("icon192"));
writeFileSync("public/icons/icon-512.png", buf("icon512"));
writeFileSync("public/icons/maskable-512.png", buf("mask512"));
const sizes = [16, 32, 48];
const datas = sizes.map((s) => buf(s));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(s, o);
  head.writeUInt8(s, o + 1);
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(datas[i].length, o + 8);
  head.writeUInt32LE(off, o + 12);
  off += datas[i].length;
});
writeFileSync(`${outDir}/favicon.ico`, Buffer.concat([head, ...datas]));
console.log("icons written");
