/**
 * Themes: the ones Theme Builder saves in this browser, its starters, and the one ui.css the
 * component library and icon maker show in a tab (opened from a file or sent by Theme Builder).
 */
import { radii, withKit, type StudioTheme } from "@/lib/theme-studio/kit/model";
import type { SavedTheme } from "@/lib/theme-studio/storage";
import { uiCss } from "./css";
import { UI_VERSION } from "./versions";
import { DEFAULT_UI, cleanSettings, withLook, type UiSettings } from "./settings";

/** Themes made in Theme Builder: [{ id, settings, updatedAt }]. Only Theme Builder lists and saves them. */
export const UI_THEMES_KEY = "purpletab:ui-themes";
/** The library's own choices: { mode, lang, fw, v }. */
export const LIBRARY_PREFS_KEY = "purpletab:ui-library";
/**
 * The ui.css the library and the icon maker show, for this tab only (sessionStorage): a file the
 * person opened, or the theme Theme Builder sent. Themes are only saved in Theme Builder.
 */
export const SHOWN_THEME_KEY = "purpletab:ui-shown-theme";

export interface ShownTheme {
  settings: UiSettings;
  /** The Theme Builder theme it came from, so its uploaded font files can be found. */
  themeId?: string;
  /** false: the file is kept, but the default look is showing. */
  on: boolean;
  /** The ui.css version the file was made with (see versions.ts). */
  version: number;
}

/** Tell the page (sidebar, What's new) that the shown ui.css changed. */
export const SHOWN_THEME_EVENT = "purpletab:shown-theme";

export function readShownTheme(raw: string | null): ShownTheme | null {
  try {
    const t = raw ? (JSON.parse(raw) as Partial<ShownTheme>) : null;
    if (!t || typeof t !== "object" || !t.settings) return null;
    return {
      settings: cleanSettings(t.settings),
      themeId: typeof t.themeId === "string" && /^[w-]{1,40}$/.test(t.themeId) ? t.themeId : undefined,
      on: t.on !== false,
      version: typeof t.version === "number" && t.version >= 1 && t.version <= UI_VERSION ? Math.round(t.version) : UI_VERSION,
    };
  } catch {
    return null;
  }
}

/** Show this theme in the component library and the icon maker, in this tab (Theme Builder's hand-off). */
export function showInLibrary(settings: UiSettings, themeId?: string) {
  try {
    sessionStorage.setItem(SHOWN_THEME_KEY, JSON.stringify({ settings, themeId, on: true, version: UI_VERSION } satisfies ShownTheme));
  } catch {
    /* storage blocked: the library opens in its default look */
  }
}

export interface StoredUiTheme {
  id: string;
  settings: UiSettings;
  updatedAt: number;
}

export interface LibraryTheme {
  /** "default", "starter-…", or "file" (the ui.css shown in this tab). */
  id: string;
  label: string;
  settings: UiSettings;
}

const starter = (id: string, name: string, s: Partial<UiSettings>, look: UiSettings["look"]): LibraryTheme => ({
  id,
  label: name,
  settings: cleanSettings({ ...withLook(DEFAULT_UI, look), ...s, name }),
});

/** Starter themes only use fonts the site hosts itself, so previews show the real font. */
export const STARTER_THEMES: LibraryTheme[] = [
  starter("starter-purple", "Purple · Soft", { colors: { ...DEFAULT_UI.colors, primary: "#7c3aed" }, font: "figtree", neutral: "brand" }, "soft"),
  starter("starter-ocean", "Ocean · Classic", { colors: { ...DEFAULT_UI.colors, primary: "#0284c7" }, font: "inter", neutral: "cool" }, "classic"),
  starter("starter-forest", "Forest · Modern", { colors: { ...DEFAULT_UI.colors, primary: "#15803d" }, font: "nunito", neutral: "warm" }, "modern"),
  starter("starter-sunset", "Sunset · Bold", { colors: { ...DEFAULT_UI.colors, primary: "#ea580c" }, font: "inter", neutral: "warm" }, "bold"),
];

export const DEFAULT_THEME: LibraryTheme = { id: "default", label: "Default look", settings: DEFAULT_UI };

const NEUTRAL: Record<string, UiSettings["neutral"]> = { zinc: "gray", gray: "gray", slate: "cool", stone: "warm" };
const DENSITY: Record<string, UiSettings["density"]> = { compact: "compact", default: "comfy", comfortable: "roomy" };

/** A theme saved in Theme Studio, as ui.css settings, so people's existing themes show here too. */
export function fromStudioTheme(saved: SavedTheme): UiSettings {
  const t: StudioTheme = withKit(saved);
  const k = t.kit;
  const colors = { ...DEFAULT_UI.colors, primary: t.brand };
  for (const name of ["secondary", "success", "danger", "warning", "info"] as const) {
    const hex = k.palette.find((p) => p.name === name)?.hex;
    if (hex && /^#[0-9a-f]{6}$/i.test(hex)) colors[name] = hex.toLowerCase();
  }
  const shadow: UiSettings["shadow"] = k.shadow === "none" ? "none" : k.look === "bold" ? "offset" : k.shadow === "strong" ? "raised" : "subtle";
  return cleanSettings({
    ...DEFAULT_UI,
    name: t.name,
    colors,
    neutral: NEUTRAL[t.neutral] ?? "gray",
    font: t.font,
    look: k.look,
    radius: radii(k).button,
    border: typeof k.border === "number" ? k.border : 1,
    shadow,
    density: DENSITY[k.density] ?? "comfy",
    headWeight: k.weight,
    motion: k.motion,
  });
}

/** Read the stored ui themes, keeping only well-formed ones. */
export function readUiThemes(raw: string | null): StoredUiTheme[] {
  try {
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(list)) return [];
    return list
      .filter((t): t is StoredUiTheme => !!t && typeof t === "object" && typeof (t as StoredUiTheme).id === "string" && /^[\w-]{1,40}$/.test((t as StoredUiTheme).id))
      .map((t) => ({ id: t.id, settings: cleanSettings(t.settings), updatedAt: typeof t.updatedAt === "number" ? t.updatedAt : 0 }));
  } catch {
    return [];
  }
}

/**
 * ui.css for the preview frames: without the font @import and the uploaded font's @font-face (its
 * files aren't on this site; the preview loads them from the browser instead). It has every component,
 * even when the theme's file leaves some out, so the previews and the library show everything.
 */
export function previewCss(s: UiSettings): string {
  return uiCss({ ...s, leaveOut: [] })
    .replace(/^@import url\([^)]*\);\n/m, "")
    .replace(/@font-face \{[^}]*\}\n*/g, "");
}

/**
 * The Playground shows hover, focus and pressed without a mouse: the same rules again, with the
 * states as classes (.is-hover, .is-focus, .is-active). Only used inside the preview frame.
 */
export function forcedStatesCss(css: string): string {
  const rules: string[] = [];
  const re = /([^{}]*:(?:hover|focus-visible|focus|active)[^{}]*)\{([^{}]*)\}/g;
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(re)) {
    const selector = m[1]
      .trim()
      .replace(/:hover/g, ".is-hover")
      .replace(/:focus-visible|:focus(?![-\w])/g, ".is-focus")
      .replace(/:active/g, ".is-active");
    if (/@|\/\*/.test(selector)) continue;
    rules.push(`${selector} {${m[2]}}`);
  }
  return rules.join("\n");
}
