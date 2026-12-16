import type { UiSettings } from "@/lib/ui-theme/settings";
/**
 * Files passed from one tool to the next ("Continue with", or the home page drop zone).
 * Kept in memory only; it survives client-side navigation and is gone when the tab closes.
 */
let pending: { files: File[]; at: number } = { files: [], at: 0 };

export function setHandoff(files: File[]) {
  pending = { files, at: Date.now() };
}

/** Files handed over in the last 15 seconds. Not cleared immediately, so React's double render in development still sees them. */
export function readHandoff(): File[] {
  return Date.now() - pending.at < 15000 ? pending.files : [];
}

export function clearHandoff() {
  pending = { files: [], at: 0 };
}

/** A palette sent to Theme Builder ("Open all in Theme Builder" in Color palette). In memory only, read once. */
export type ThemeSeed = { hex: string; share: number }[];
let themeSeed: { colours: ThemeSeed; at: number } | null = null;

export function setThemeSeed(colours: ThemeSeed) {
  themeSeed = { colours, at: Date.now() };
}

export function takeThemeSeed(): ThemeSeed | null {
  return themeSeed && Date.now() - themeSeed.at < 15000 ? themeSeed.colours : null;
}

export function clearThemeSeed() {
  themeSeed = null;
}

/** A ui.css to open in Theme Builder (Components → "Change it in Theme Builder first"). In memory only, read once. */
let themeToOpen: { settings: UiSettings; at: number } | null = null;

export function setThemeToOpen(settings: UiSettings) {
  themeToOpen = { settings, at: Date.now() };
}

export function takeThemeToOpen(): { settings: UiSettings } | null {
  const t = themeToOpen && Date.now() - themeToOpen.at < 15000 ? themeToOpen : null;
  themeToOpen = null;
  return t;
}

/** Text for another tool ("Make a QR code" in the link tools). In memory only, read once. */
let textFor: { slug: string; text: string; at: number } | null = null;

export function setTextFor(slug: string, text: string) {
  textFor = { slug, text, at: Date.now() };
}

export function takeTextFor(slug: string): string | null {
  const t = textFor && textFor.slug === slug && Date.now() - textFor.at < 15000 ? textFor.text : null;
  if (t !== null) textFor = null;
  return t;
}
