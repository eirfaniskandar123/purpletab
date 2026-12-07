/**
 * ui.js from src/lib/ui-theme/ui-script.js and its modules (ui-chart.js, ui-table.js, ui-data-table.js): one function, run once the page has
 * loaded, and kept as window.uiEnhance for content added later. Loading it twice is fine, and a
 * newer version takes over from an older one already on the page (a script pasted by an older Blade
 * file): it only adds what isn't set up yet.
 * buildUiJs is the file (served at /ui.js); buildUiScript is the same inside <script> tags, to paste.
 *
 * The file is made of pieces (scriptPieces), so Theme Builder can leave out the modules a theme doesn't
 * use and write a minified copy. The assembly in src/lib/ui-theme/ui-script-parts.ts follows buildUiJs;
 * a test checks that with every module it gives the same file.
 */
const norm = (s) => s.replace(/\r\n/g, "\n").trim();

/** The parts of ui.js: its first line, the number scripts compare, the core and each module (as plain function declarations). */
export function scriptPieces(main, ...modules) {
  const [header, ...rest] = norm(main).split("\n");
  if (!/· version \d+\.\d+\.\d+ ·/.test(header)) throw new Error("ui-script.js: the first line must say · version MAJOR.MINOR.PATCH ·");
  // The whole number scripts compare (window.uiEnhance.version): older ui.js files check it with >=.
  const version = Number(rest.join("\n").match(/^\/\/ Feature number (\d+) /m)?.[1]);
  if (!version) throw new Error("ui-script.js: the second line must say // Feature number N");
  const core = rest.join("\n").replace(/^import .*\n+/gm, "").replace(/^export function /gm, "function ");
  const names = ["uiCharts", "uiTables", "uiDataTables"];
  const mods = modules.map((m) => `${norm(m).replace(/^export function /gm, "function ")}\n`);
  if (mods.length !== names.length) throw new Error("ui-script: expected the modules charts, tables and data tables");
  return { header, version, core, modules: Object.fromEntries(names.map((n, i) => [n, mods[i]])) };
}

export function buildUiJs(main, ...modules) {
  const p = scriptPieces(main, ...modules);
  const inner = [
    `if (window.uiEnhance && window.uiEnhance.version >= ${p.version}) return;`,
    ...Object.values(p.modules),
    "",
    p.core,
    "window.uiEnhance = uiEnhance;",
    `uiEnhance.version = ${p.version};`,
    'if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => uiEnhance(document));',
    "else uiEnhance(document);",
  ].join("\n");
  return `${p.header}\n(() => {\n${inner.replace(/^(?=.)/gm, "  ")}\n})();\n`;
}

export const buildUiScript = (main, ...modules) => `<script>\n${buildUiJs(main, ...modules).trim()}\n</script>`;
