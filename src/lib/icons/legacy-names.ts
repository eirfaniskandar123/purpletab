/**
 * Lucide names that Phosphor draws under another name. The component library used to call its icons
 * by Lucide's names (trash-2, circle-check, chevron-down), and pages built with it still do. A
 * Phosphor icon keeps these as older names, as Lucide did for its own renames: search finds them,
 * and ticking one writes the symbol under the name your code asks for.
 * A Lucide name that Phosphor also uses for the same idea (heart, house, user) needs no entry.
 */
export const LEGACY_NAMES: Record<string, string> = {
  "chevron-down": "caret-down",
  "chevron-up": "caret-up",
  "chevron-left": "caret-left",
  "chevron-right": "caret-right",
  "chevrons-up-down": "caret-up-down",
  "circle-alert": "warning-circle",
  "circle-check": "check-circle",
  "circle-x": "x-circle",
  "circle-user": "user-circle",
  "circle-play": "play-circle",
  ellipsis: "dots-three",
  "ellipsis-vertical": "dots-three-vertical",
  filter: "funnel",
  inbox: "tray",
  "log-out": "sign-out",
  "log-in": "sign-in",
  mail: "envelope",
  menu: "list",
  search: "magnifying-glass",
  send: "paper-plane-tilt",
  settings: "gear",
  "trash-2": "trash",
  "triangle-alert": "warning",
  "layout-dashboard": "squares-four",
  "trending-down": "trend-down",
  "trending-up": "trend-up",
  "columns-3": "columns",
  save: "floppy-disk",
  "message-circle": "chat-circle",
  "message-square": "chat",
  "share-2": "share-network",
  zap: "lightning",
  "volume-2": "speaker-high",
  mic: "microphone",
  "external-link": "arrow-square-out",
  "eye-off": "eye-slash",
  wifi: "wifi-high",
  music: "music-note",
  "square-pen": "note-pencil",
};

/** Phosphor name to the Lucide names it answers to. */
export const LEGACY_BY_PHOSPHOR: Record<string, string[]> = Object.entries(LEGACY_NAMES).reduce<Record<string, string[]>>((by, [lucide, phosphor]) => {
  if (lucide !== phosphor) (by[phosphor] ??= []).push(lucide);
  return by;
}, {});
