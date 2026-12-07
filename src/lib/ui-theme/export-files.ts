/**
 * The files Theme Builder's Export step hands over. One switch, Minified, picks between ui.css and
 * ui.min.css, and between ui.js and ui.min.js. The switch is a preference of the person, not part of the
 * theme, so it is kept in the browser and not inside the file.
 */
import { minifyCss } from "./minify";
import { uiCss } from "./css";
import type { UiSettings } from "./settings";

export const EXPORT_MINIFIED_KEY = "purpletab:export-minified";

export const cssName = (minified: boolean) => (minified ? "ui.min.css" : "ui.css");
export const jsName = (minified: boolean) => (minified ? "ui.min.js" : "ui.js");

/** The ui.css (or ui.min.css) for a theme. */
export function exportCss(s: UiSettings, minified: boolean): string {
  const css = uiCss(s);
  return minified ? minifyCss(css) : css;
}

/** The link line for a Laravel layout. */
export const cssLine = (minified: boolean) => `<link rel="stylesheet" href="{{ asset('css/${cssName(minified)}') }}">`;

/** The script line for a Laravel layout, and for a plain HTML page. */
export const jsLine = (minified: boolean, html = false) => (html ? `<script src="js/${jsName(minified)}" defer></script>` : `<script src="{{ asset('js/${jsName(minified)}') }}" defer></script>`);

/** A size like "162 KB", or "9.4 KB" below ten. */
export function sizeLabel(bytes: number): string {
  const kb = bytes / 1024;
  return kb < 10 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
}
