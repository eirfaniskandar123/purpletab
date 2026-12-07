/**
 * ui.js made from its parts: the whole file, or only the modules a theme uses, readable or minified.
 * Follows buildUiJs in scripts/ui-script-build.mjs (a test checks that with every module it gives
 * the same file as /ui.js). A module left out becomes an empty function, so the core, which calls all
 * of them, stays exactly as it is.
 */
import { UI_FEATURE, UI_HEADER, UI_PIECES, UI_PIECES_MIN } from "./ui-script-pieces";

export type ScriptModule = keyof typeof UI_PIECES.modules;
export const SCRIPT_MODULES = Object.keys(UI_PIECES.modules) as ScriptModule[];

/** What each module is for, in words a person would use. */
export const SCRIPT_MODULE_LABEL: Record<ScriptModule, string> = {
  uiCharts: "charts",
  uiTables: "tables on phones",
  uiDataTables: "data tables",
};

export function buildScript(use: readonly ScriptModule[], minified: boolean): string {
  const has = (m: ScriptModule) => use.includes(m);
  const guard = `if (window.uiEnhance && window.uiEnhance.version >= ${UI_FEATURE}) return;`;
  if (!minified) {
    const inner = [
      guard,
      ...SCRIPT_MODULES.map((m) => (has(m) ? UI_PIECES.modules[m] : `function ${m}() {}\n`)),
      "",
      UI_PIECES.core,
      "window.uiEnhance = uiEnhance;",
      `uiEnhance.version = ${UI_FEATURE};`,
      'if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => uiEnhance(document));',
      "else uiEnhance(document);",
    ].join("\n");
    return `${UI_HEADER}\n(() => {\n${inner.replace(/^(?=.)/gm, "  ")}\n})();\n`;
  }
  const body = [
    `if(window.uiEnhance&&window.uiEnhance.version>=${UI_FEATURE})return;`,
    ...SCRIPT_MODULES.map((m) => (has(m) ? UI_PIECES_MIN.modules[m] : `function ${m}(){}`)),
    UI_PIECES_MIN.core,
    `window.uiEnhance=uiEnhance;uiEnhance.version=${UI_FEATURE};`,
    'document.readyState==="loading"?document.addEventListener("DOMContentLoaded",()=>uiEnhance(document)):uiEnhance(document);',
  ].join("\n");
  return `${UI_HEADER}\n(()=>{\n${body}\n})();\n`;
}

/** The same script inside <script> tags, for people who paste it instead of adding the file. */
export const asScriptTag = (js: string) => `<script>\n${js.trim()}\n</script>`;
