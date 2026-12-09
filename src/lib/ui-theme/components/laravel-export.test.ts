import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "vitest";
import { uiCss } from "../css";
import { DEFAULT_UI, cleanSettings } from "../settings";
import { spriteFile, symbolFor } from "../../icons/sprite";
import { ICON_DATA } from "../icon-data";
import { UI_JS } from "../ui-script-text";
import { UI_COMPONENTS } from "./index";

/**
 * Puts every component into a Laravel app to try them for real. Skipped unless PT_LARAVEL is set:
 *   PT_LARAVEL=/path/to/laravel-app npx vitest run laravel-export
 * Writes resources/views/components/pt/*, public/ui-icons.min.svg, one view per example in
 * resources/views/pt-lib/, public/css/ui.css and public/js/ui.js. Then render the views in that app.
 *
 * It also writes two pages that show every example, pt-cmp/bs-html (the HTML) and pt-cmp/bs-blade
 * (the Blade components), so the two can be compared element by element. Add ?mode=dark for dark.
 * PT_SETTINGS='{"look":"bold","base":15,"density":"compact"}' exports ui.css in another theme.
 */
const settings = cleanSettings({ ...DEFAULT_UI, ...JSON.parse(process.env.PT_SETTINGS ?? "{}") });
type Comp = (typeof UI_COMPONENTS)[number];
type Ex = Comp["examples"][number];
const BS_HEAD = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css">
<link rel="stylesheet" href="/css/ui.css">
<script src="/js/ui.js" defer></script>`;
const page = (head: string, body: string) => `<!doctype html>
<html lang="en" data-bs-theme="{{ request('mode', 'light') }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head}
</head>
<body>
<main style="padding:16px;display:grid;gap:24px">
${body}
</main>
</body>
</html>
`;
const section = (id: string, inner: string) => `<section data-ex="${id}">\n${inner}\n</section>`;
const all = (fn: (c: Comp, e: Ex) => string | null) => UI_COMPONENTS.flatMap((c) => c.examples.map((e) => fn(c, e)).filter((x): x is string => x !== null)).join("\n");
const isPage = (c: Comp) => c.id === "layout" || c.id === "auth-layout";
const target = process.env.PT_LARAVEL;

it.skipIf(!target)("exports the components to a Laravel app", () => {
  const at = (p: string) => join(target!, p);
  for (const d of ["resources/views/components/pt", "resources/views/pt-lib"]) {
    rmSync(at(d), { recursive: true, force: true });
    mkdirSync(at(d), { recursive: true });
  }
  for (const c of UI_COMPONENTS) {
    writeFileSync(at(`resources/views/components/pt/${c.id}.blade.php`), c.source);
    for (const e of c.examples) writeFileSync(at(`resources/views/pt-lib/${c.id}--${e.id}.blade.php`), `${e.blade}\n`);
  }
  rmSync(at("resources/views/icons"), { recursive: true, force: true });
  mkdirSync(at("public"), { recursive: true });
  writeFileSync(at("public/ui-icons.min.svg"), spriteFile(Object.entries(ICON_DATA).map(([name, inner]) => symbolFor(name, inner, true))));
  mkdirSync(at("public/css"), { recursive: true });
  writeFileSync(at("public/css/ui.css"), uiCss(settings));
  mkdirSync(at("public/js"), { recursive: true });
  writeFileSync(at("public/js/ui.js"), UI_JS);

  // The chart examples with dummy rows, runnable at /{id}-demo. Add this line to the app's
  // routes/web.php once: require __DIR__.'/pt-demos.php';
  const routes: string[] = [];
  for (const c of UI_COMPONENTS) {
    const [route, view] = c.usage?.split(/\n\{\{-- resources\/views\/[^\n]*--\}\}\n/) ?? [];
    if (!view) continue;
    routes.push(route.replace("// routes/web.php\n", ""));
    writeFileSync(at(`resources/views/${c.id}-demo.blade.php`), page(BS_HEAD, view));
    // What the docs preview shows, to compare with what the app draws.
    writeFileSync(at(`public/pt-preview-${c.id}.html`), c.usagePreview?.html ?? "");
  }
  mkdirSync(at("routes"), { recursive: true });
  writeFileSync(at("routes/pt-demos.php"), `<?php\n\nuse Illuminate\\Support\\Facades\\Route;\n\n${routes.join("\n")}`);

  rmSync(at("resources/views/pt-cmp"), { recursive: true, force: true });
  mkdirSync(at("resources/views/pt-cmp"), { recursive: true });
  const html = all((c, e) => (isPage(c) ? null : section(`${c.id}--${e.id}`, `@verbatim\n${e.html}\n@endverbatim`)));
  writeFileSync(at("resources/views/pt-cmp/bs-html.blade.php"), page(BS_HEAD, html));
  const blade = all((c, e) => (isPage(c) ? null : section(`${c.id}--${e.id}`, `@include('pt-lib.${c.id}--${e.id}')`)));
  writeFileSync(at("resources/views/pt-cmp/bs-blade.blade.php"), page(BS_HEAD, blade));
});
