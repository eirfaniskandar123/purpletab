/**
 * The Icons page: Lucide's icons, search, and the code to copy (HTML with ui.css, Blade, an SVG
 * file). The data comes from public/lucide/lucide-<version>.json (scripts/gen-icon-library.mjs).
 */
import { SPRITE_FILE, SYMBOL_PREFIX } from "./sprite";

export interface Icon {
  name: string;
  /** The shapes inside <svg>: path, circle, rect, line, polyline, polygon, ellipse. */
  inner: string;
  tags: string[];
  categories: string[];
  /** Older names for the same drawing (trash-2 for trash). */
  aliases: string[];
  /** Phosphor only: the name without the weight (floppy-disk for floppy-disk-bold). Search looks at this. */
  base?: string;
  /** Phosphor only: the Lucide names this icon answers to, in every weight. Search finds them. Only the regular weight writes them to the icon file (as aliases). */
  legacy?: string[];
  /** Phosphor only: filled shapes on a 256 grid, not 2px lines on a 24 grid. */
  fill?: boolean;
}

/** The JSON file: { version, categories: [title], icons: [[name, inner, "tags", [categoryIndex], [alias]]] }. */
export interface IconFile {
  version: string;
  categories: string[];
  icons: [string, string, string, number[], string[]][];
}

export function readIconFile(f: IconFile): Icon[] {
  return f.icons.map(([name, inner, tags, cats, aliases]) => ({
    name,
    inner,
    tags: tags ? tags.split(" ") : [],
    categories: cats.map((i) => f.categories[i]).filter(Boolean),
    aliases,
  }));
}

/** Everyday words that aren't in an icon's name or Lucide's tags. */
const SYNONYMS: Record<string, string[]> = {
  delete: ["trash"],
  remove: ["trash", "x", "minus", "circle-minus"],
  edit: ["pencil", "pen", "square-pen"],
  home: ["house"],
  close: ["x", "circle-x"],
  cart: ["shopping-cart", "shopping-bag"],
  basket: ["shopping-basket", "shopping-cart"],
  money: ["banknote", "wallet", "coins", "circle-dollar-sign"],
  pay: ["credit-card", "wallet", "banknote"],
  email: ["mail"],
  add: ["plus", "circle-plus", "square-plus"],
  new: ["plus", "file-plus"],
  warning: ["triangle-alert", "circle-alert"],
  error: ["circle-x", "octagon-alert", "circle-alert"],
  success: ["circle-check", "check"],
  done: ["check", "circle-check"],
  options: ["ellipsis", "ellipsis-vertical", "settings"],
  more: ["ellipsis", "ellipsis-vertical"],
  gear: ["settings", "cog"],
  location: ["map-pin"],
  address: ["map-pin", "house"],
  time: ["clock"],
  date: ["calendar"],
  profile: ["user", "circle-user"],
  account: ["user", "circle-user"],
  logout: ["log-out"],
  login: ["log-in"],
  photo: ["image", "camera"],
  picture: ["image"],
  like: ["heart", "thumbs-up"],
  hamburger: ["menu"],
  share: ["share", "share-2", "send"],
  save: ["save", "download"],
  upload: ["upload", "cloud-upload"],
  notification: ["bell"],
  password: ["lock", "key-round", "eye", "eye-off"],
  show: ["eye"],
  hide: ["eye-off"],
  dashboard: ["layout-dashboard", "gauge"],
  order: ["package", "receipt", "shopping-bag"],
  invoice: ["receipt", "file-text"],
  print: ["printer"],
  phone: ["phone", "smartphone"],
  chat: ["message-circle", "message-square"],
  sort: ["arrow-up-down", "arrow-down-wide-narrow", "chevrons-up-down"],
};

/** The same, for Phosphor's names (a Phosphor icon's name is not Lucide's: floppy-disk, not save). */
const PHOSPHOR_SYNONYMS: Record<string, string[]> = {
  delete: ["trash", "trash-simple"],
  remove: ["trash", "x", "minus", "x-circle", "minus-circle"],
  edit: ["pencil", "pencil-simple", "note-pencil"],
  save: ["floppy-disk", "download-simple"],
  home: ["house"],
  close: ["x", "x-circle"],
  cart: ["shopping-cart", "shopping-bag", "basket"],
  money: ["money", "coins", "wallet", "currency-dollar"],
  pay: ["credit-card", "wallet", "money"],
  email: ["envelope"],
  mail: ["envelope"],
  add: ["plus", "plus-circle", "plus-square"],
  warning: ["warning", "warning-circle"],
  error: ["x-circle", "warning-circle", "warning-octagon"],
  success: ["check-circle", "check"],
  done: ["check", "check-circle"],
  options: ["dots-three", "dots-three-vertical", "gear"],
  more: ["dots-three", "dots-three-vertical"],
  settings: ["gear", "sliders"],
  gear: ["gear", "gear-six"],
  location: ["map-pin"],
  address: ["map-pin", "house"],
  time: ["clock"],
  date: ["calendar"],
  profile: ["user", "user-circle"],
  account: ["user", "user-circle"],
  logout: ["sign-out"],
  login: ["sign-in"],
  photo: ["image", "camera"],
  picture: ["image"],
  like: ["heart", "thumbs-up"],
  hamburger: ["list"],
  menu: ["list"],
  share: ["share", "share-network"],
  upload: ["upload", "upload-simple", "cloud-arrow-up"],
  download: ["download", "download-simple", "cloud-arrow-down"],
  notification: ["bell"],
  password: ["lock", "key", "eye", "eye-slash"],
  show: ["eye"],
  hide: ["eye-slash"],
  dashboard: ["squares-four", "gauge"],
  order: ["package", "receipt"],
  invoice: ["receipt", "file-text"],
  print: ["printer"],
  chat: ["chat-circle", "chat"],
  search: ["magnifying-glass"],
  sort: ["arrows-down-up", "sort-ascending", "sort-descending"],
  link: ["link", "link-simple"],
};

const words = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);

/**
 * Icons that match every word of the query, best first: the exact name, then names that start with
 * the word, names that contain it, older names, everyday words (delete → trash) and Lucide's tags.
 */
export function searchIcons(icons: Icon[], query: string, category?: string | null): Icon[] {
  const pool = category ? icons.filter((i) => i.categories.includes(category)) : icons;
  const q = words(query);
  if (!q.length) return pool;
  const joined = q.join("-");
  const scored: [Icon, number][] = [];
  for (const icon of pool) {
    let total = 0;
    // A Phosphor icon is searched by its plain name (floppy-disk), not floppy-disk-bold.
    const name = icon.base ?? icon.name;
    const older = icon.legacy ? [...icon.aliases, ...icon.legacy] : icon.aliases;
    const synonyms = icon.fill ? PHOSPHOR_SYNONYMS : SYNONYMS;
    for (const w of q) {
      const parts = name.split("-");
      let s = 0;
      if (name === w || name === joined) s = 100;
      else if (older.includes(w) || older.includes(joined)) s = 90;
      else if (parts.includes(w)) s = 80;
      else if (name.startsWith(w)) s = 70;
      else if (parts.some((p) => p.startsWith(w))) s = 55;
      else if (name.includes(w)) s = 40;
      else if (older.some((a) => a.startsWith(w))) s = 35;
      else if (Object.entries(synonyms).some(([k, list]) => k.startsWith(w) && w.length >= 3 && list.includes(name))) s = 50;
      else if (icon.tags.some((t) => t === w)) s = 25;
      else if (w.length >= 3 && icon.tags.some((t) => t.startsWith(w))) s = 15;
      else if (w.length >= 3 && icon.categories.some((c) => c.toLowerCase().startsWith(w))) s = 5;
      if (!s) {
        total = 0;
        break;
      }
      total += s;
    }
    // Shorter names first among equals: "cart" before "cart-arrow-down".
    if (total) scored.push([icon, total - name.length / 100]);
  }
  return scored.sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).map(([i]) => i);
}

/* ---------- Code to copy ---------- */

export type IconFormat = "html" | "blade" | "svg";
/** A theme colour's name, "text" for the text colour, or your own #rrggbb. */
export type IconColor = "text" | "primary" | "success" | "danger" | "muted" | `#${string}`;
export interface IconStyle {
  /** px, any positive number */
  size: number;
  stroke: number;
  color: IconColor;
}
export const DEFAULT_STYLE: IconStyle = { size: 20, stroke: 2, color: "text" };
/** The shortcuts. Any other number can be typed. */
export const SIZES = [16, 20, 24, 32, 48] as const;
export const STROKES = [1, 1.5, 2, 2.5] as const;
export const COLORS = ["text", "primary", "success", "danger", "muted"] as const;

const own = (color: IconColor) => (color.startsWith("#") ? color : "");
const themeClass = (color: IconColor) => (color === "text" || own(color) ? "" : `ui-text-${color}`);

/** The shapes one per line, for code. */
const lines = (inner: string, indent = "  ") =>
  inner
    .replace(/\/></g, "/>\n<")
    .split("\n")
    .map((l) => indent + l)
    .join("\n");
const paint = (stroke: number, color = "currentColor") => `fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"`;
const symbolUse = (name: string) => `<use href="/${SPRITE_FILE}#${SYMBOL_PREFIX}${name}"></use>`;

/** The ui.css icon is 1.25em (20px next to 16px text); other sizes and your own colour go in a style. */
function uiStyle(s: IconStyle): string {
  const style = [s.size !== 20 && `width: ${s.size}px; height: ${s.size}px`, own(s.color) && `color: ${own(s.color)}`].filter(Boolean).join("; ");
  return style ? ` style="${style}"` : "";
}

/** A Phosphor icon is filled shapes and carries its own fill in the icon file, so the stroke settings are left out. */
const strokeAttrs = (icon: Icon, stroke: number) => (icon.fill ? "" : ` ${paint(stroke)}`);

export function iconCode(icon: Icon, format: IconFormat, s: IconStyle): string {
  switch (format) {
    case "html": {
      const cls = ["ui-icon", themeClass(s.color)].filter(Boolean).join(" ");
      return `<svg class="${cls}"${uiStyle(s)}${strokeAttrs(icon, s.stroke)} aria-hidden="true">\n  ${symbolUse(icon.name)}\n</svg>`;
    }
    case "svg":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${s.size}" height="${s.size}" ${icon.fill ? `viewBox="0 0 256 256" fill="${own(s.color) || "currentColor"}"` : `viewBox="0 0 24 24" ${paint(s.stroke, own(s.color) || "currentColor")}`}>\n${lines(icon.inner)}\n</svg>\n`;
    case "blade": {
      const extra = [s.size !== 20 && `size="${s.size}"`, !icon.fill && s.stroke !== 2 && `stroke="${s.stroke}"`, s.color !== "text" && `color="${s.color}"`].filter(Boolean);
      return `<x-pt.icon name="${icon.name}"${extra.length ? ` ${extra.join(" ")}` : ""} />`;
    }
  }
}

/** A standalone SVG file, for downloads. */
export const svgFile = (icon: Icon, s: IconStyle) => iconCode(icon, "svg", s);

/** The icon in three ui.css buttons: before the text, after it, and on its own with a label. */
export function buttonCode(icon: Icon, format: Exclude<IconFormat, "svg">, stroke = 2): string {
  const n = icon.name;
  if (format === "blade") {
    return [
      `<x-pt.button icon="${n}">Add to cart</x-pt.button>`,
      `<x-pt.button icon="${n}" icon-position="end" variant="outline">Checkout</x-pt.button>`,
      `<x-pt.button icon="${n}" label="Open cart" />`,
    ].join("\n");
  }
  const i = `<svg class="ui-icon"${strokeAttrs(icon, stroke)} aria-hidden="true">${symbolUse(n)}</svg>`;
  return [
    `<button type="button" class="ui-btn">${i}Add to cart</button>`,
    `<button type="button" class="ui-btn ui-btn-outline">Checkout${i}</button>`,
    `<button type="button" class="ui-btn ui-btn-icon" aria-label="Open cart" title="Open cart">${i}</button>`,
  ].join("\n");
}
