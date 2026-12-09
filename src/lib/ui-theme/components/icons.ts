import { ICON_DATA } from "../icon-data";

/** An inline Lucide icon for HTML examples. Decorative: hidden from screen readers. */
export function svg(name: string, cls = "ui-icon"): string {
  const d = ICON_DATA[name];
  if (!d) throw new Error(`Unknown icon: ${name}`);
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

/** Every icon name Blade code asks for (icon="…" and <x-pt.icon name="…">). Comments don't count. */
export function iconsIn(blade: string): string[] {
  const names = new Set<string>();
  for (const m of blade.replace(/\{\{--[\s\S]*?--\}\}/g, "").matchAll(/\bicon="([a-z0-9-]+)"|<x-pt\.icon\s+name="([a-z0-9-]+)"/g)) names.add(m[1] ?? m[2]);
  return [...names];
}
