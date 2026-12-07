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

const BOOTSTRAP = "5.3.9";

/**
 * A starting layout for a Laravel app: an anonymous component, used as `<x-layouts.app title="Orders">…</x-layouts.app>`.
 * It loads Bootstrap, then the file that was exported (ui.css or ui.min.css), then ui.js only when something
 * that was kept needs it. The light and dark switch is only there when dark mode follows `data-bs-theme`.
 */
export function starterLayout(o: { dark: UiSettings["dark"]; minified: boolean; script: boolean }): string {
  const head = [
    '    <meta charset="utf-8">',
    '    <meta name="viewport" content="width=device-width, initial-scale=1">',
    '    <meta name="csrf-token" content="{{ csrf_token() }}">',
    "    <title>{{ isset($title) ? $title . ' · ' : '' }}{{ config('app.name') }}</title>",
    `    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@${BOOTSTRAP}/dist/css/bootstrap.min.css">`,
    `    ${cssLine(o.minified)}`,
    ...(o.script ? [`    ${jsLine(o.minified)}`] : []),
    ...(o.dark === "attribute" ? ["    <script>document.documentElement.dataset.bsTheme = localStorage.getItem('theme') || 'light';</script>"] : []),
  ];
  return `{{-- resources/views/components/layouts/app.blade.php. Use it as <x-layouts.app title="Orders">…</x-layouts.app> --}}
@props(['title' => null])

<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
${head.join("\n")}
</head>
<body>
    <main class="container py-4">
        {{ $slot }}
    </main>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@${BOOTSTRAP}/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
`;
}

/** A size like "162 KB", or "9.4 KB" below ten. */
export function sizeLabel(bytes: number): string {
  const kb = bytes / 1024;
  return kb < 10 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
}
