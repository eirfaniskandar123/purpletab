import type { KitSettings } from "./kit/model";
import type { ThemeInput } from "./palette";

export interface SavedTheme extends ThemeInput {
  id: string;
  updatedAt: number;
  /** Bootstrap kit settings. Themes saved before the kit existed don't have them. */
  kit?: KitSettings;
}

const KEY = "purpletab:themes";

export const STARTERS: SavedTheme[] = [
  { id: "starter-purpletab", name: "PurpleTab", brand: "#7c3aed", neutral: "zinc", radius: 0.5, font: "figtree", updatedAt: 0 },
  { id: "starter-ocean", name: "Ocean dashboard", brand: "#2563eb", neutral: "slate", radius: 0.375, font: "inter", updatedAt: 0 },
  { id: "starter-forest", name: "Forest shop", brand: "#0d9488", neutral: "stone", radius: 0.25, font: "nunito", updatedAt: 0 },
];

/** Themes saved in this browser (localStorage). Never sent anywhere. */
export function loadThemes(): SavedTheme[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedTheme[]) : null;
    const ok = Array.isArray(list) ? list.filter((t) => t && typeof t.id === "string" && typeof t.brand === "string" && typeof t.name === "string") : [];
    return ok.length ? ok : STARTERS;
  } catch {
    return STARTERS;
  }
}
