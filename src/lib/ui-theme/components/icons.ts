import { ICON_DATA } from "../icon-data";

/** An inline Lucide icon for HTML examples. Decorative: hidden from screen readers. */
export function svg(name: string, cls = "ui-icon"): string {
  const d = ICON_DATA[name];
  if (!d) throw new Error(`Unknown icon: ${name}`);
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

/** resources/views/icons/{name}.blade.php: just the drawing; x-pt.icon wraps it in <svg>. */
export function iconFile(name: string): string {
  const d = ICON_DATA[name];
  if (!d) throw new Error(`Unknown icon: ${name}`);
  return `${d.replace(/ \/></g, " />\n<")}\n`;
}

/** Every icon name an example's Blade code asks for (icon="…" and <x-pt.icon name="…">). */
export function iconsIn(blade: string): string[] {
  const names = new Set<string>();
  for (const m of blade.matchAll(/\bicon="([a-z0-9-]+)"|<x-pt\.icon\s+name="([a-z0-9-]+)"/g)) names.add(m[1] ?? m[2]);
  return [...names];
}
