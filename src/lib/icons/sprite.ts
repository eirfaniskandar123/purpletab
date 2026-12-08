/**
 * ui-icons.min.svg: one file with a <symbol> for each icon you picked, one to a line, so new lines
 * can be pasted in above </svg>. x-pt.icon (and plain HTML) point at a symbol with <use>, and the
 * size, stroke and colour set on the outer <svg> reach the drawing.
 */
export const SPRITE_FILE = "ui-icons.min.svg";
export const SYMBOL_PREFIX = "ui-i-";
/** Bigger than all of Lucide. Anything over it isn't an icon file. */
export const SPRITE_LIMIT = 4_000_000;

const NOTICE =
  "<!-- ui-icons · PurpleTab. Icons by Lucide (ISC licence, © Lucide Icons and Contributors), some from Feather (MIT licence, © Cole Bemis). https://purple-tab.vercel.app/lucide/LICENSE.txt -->";

/** One icon in the file: its name (the symbol's id without ui-i-) and the whole <symbol>. */
export interface SpriteIcon {
  name: string;
  symbol: string;
}

export function symbolFor(name: string, inner: string): SpriteIcon {
  return { name, symbol: `<symbol id="${SYMBOL_PREFIX}${name}" viewBox="0 0 24 24">${inner.replace(/ \/>/g, "/>")}</symbol>` };
}

/** The file. `others` are symbols of your own that came in with an opened file: they stay as they are. */
export function spriteFile(icons: SpriteIcon[], others: string[] = []): string {
  return `${['<svg xmlns="http://www.w3.org/2000/svg">', NOTICE, ...others, ...icons.map((i) => i.symbol), "</svg>"].join("\n")}\n`;
}

/** What's in an icon file, or null if it isn't one. A name that appears twice keeps its last drawing, as pasting a new line would mean. */
export function readSprite(text: string): { icons: SpriteIcon[]; others: string[] } | null {
  if (!/<svg[\s>]/.test(text)) return null;
  const icons = new Map<string, string>();
  const others: string[] = [];
  for (const m of text.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<symbol\b[^>]*?(?:\/>|>[\s\S]*?<\/symbol>)/g)) {
    const id = /\sid\s*=\s*(["'])(.*?)\1/.exec(m[0])?.[2];
    if (id?.startsWith(SYMBOL_PREFIX)) icons.set(id.slice(SYMBOL_PREFIX.length), m[0]);
    else others.push(m[0]);
  }
  if (!icons.size && !others.length) return null;
  return { icons: [...icons].map(([name, symbol]) => ({ name, symbol })), others };
}
